# Unifaun Packages SuiteScript 2.1 - Refactoring Documentation

## Overview

This document describes the complete refactoring of the Unifaun Packages SuiteScript from a legacy SuiteScript 1.0 implementation (v3.8) to a professional SuiteScript 2.1 implementation with modern best practices.

## What Changed

### 1. **Architecture & Structure**

#### Before (SuiteScript 1.0)
- Single monolithic function `suitelet()` with 2500+ lines
- Mixed GET and POST logic in same function
- Heavy use of deprecated `nlapiXX` functions
- Global variable scope throughout

#### After (SuiteScript 2.1)
- Module pattern with `define()` and dependency injection
- ES6 standard module exports
- Organized into focused, single-responsibility functions
- Centralized configuration constants
- Clear separation of concerns

### 2. **Code Organization**

```
CONFIG                          - All configuration constants
├── RECORD_TYPES               - Standard NS record types
├── CUSTOM_RECORDS             - Custom record IDs
├── FIELDS                      - Field IDs (custom body fields)
├── API                         - API endpoints and configuration
├── HTTP_CODES                  - HTTP response codes
└── PRINT_MEDIA                 - Print media type constants

ENTRY POINT
├── doPost()                    - Main SuiteScript entry point

CORE FUNCTIONS
├── loadSettings()              - Load nShift configuration
├── savePackagesFromForm()      - Save packages from form
├── processShipments()          - Orchestrate shipment processing
├── buildShipmentData()         - Build nShift API payload
├── sendToNShift()              - Send to nShift API
└── handleDocuments()           - Retrieve and store documents

HELPER FUNCTIONS
├── loadFulfillmentData()       - Load fulfillment record data
├── loadPackages()              - Query packages for fulfillment
├── getSenderAddress()          - Build sender address object
├── getReceiverAddress()        - Build receiver address object
├── buildParcelsArray()         - Build parcels for shipment
├── getLocationsFromLineItems() - Extract location from items
└── Multiple data loaders       - loadLocationData, loadSubsidiaryData, etc.

UTILITIES
├── isEmpty()                   - Check for empty values
├── isValidSettings()           - Validate configuration
├── encodeCredentials()         - Encode Basic Auth
└── redirectWithError()         - Error handling redirect
```

### 3. **Best Practices Implemented**

#### Configuration Management
```javascript
const CONFIG = {
    RECORD_TYPES: { ... },    // All record type IDs in one place
    CUSTOM_RECORDS: { ... },  // Custom record IDs
    FIELDS: { ... },          // Field IDs
    API: { ... }              // API endpoints
};

// Usage: CONFIG.RECORD_TYPES.ITEM_FULFILLMENT
// Benefits: Centralized, easy to maintain, no magic strings
```

#### Modular Design
- Each function does one thing well
- Functions are easily testable and reusable
- Dependencies are explicit in function parameters

#### Error Handling
```javascript
try {
    // Operation
} catch (e) {
    log.error({ 
        title: 'Operation Failed', 
        details: e.message 
    });
    return { success: false, error: e.message };
}
```

#### Document Structure
```javascript
/**
 * Describe what the function does
 * @param {Type} paramName Description
 * @param {Type} paramName2 Description
 * @returns {Type} What is returned
 */
function myFunction(paramName, paramName2) { ... }
```

#### Proper API Usage
```javascript
// Old (SS1.0)
var rec = nlapiLoadRecord('record', id);
var val = rec.getFieldValue('field');

// New (SS2.1)
var rec = record.load({ 
    type: 'record', 
    id: id 
});
var val = rec.getValue('field');

// Search usage
var results = search.create({
    type: 'record',
    filters: [['field', 'is', 'value']],
    columns: ['field1', 'field2']
}).run().getRange(0, 1000);
```

### 4. **Naming Conventions**

| Old Pattern | New Pattern | Reason |
|------------|-------------|---------|
| `d_name` | `receiverName` | Self-documenting |
| `s_addr1` | `senderAddr1` | Clear scope indicator |
| `dm` | `deliveryMethod` | Explicit, no guessing |
| `ffrec` | `fulfillmentRec` | Professional naming |
| `tranid` | `fulfillmentId` | No abbreviations |

### 5. **Function-by-Function Improvements**

#### Package Loading
```javascript
// Old: Multiple variable declarations, nested conditionals
var qty=ffrec.getLineItemValue('item', 'quantity', j);
var item=ffrec.getLineItemValue('item', 'item', j);
// ... 10 more lines of similar code

// New: Focused function with return object
function loadPackages(fulfillmentId) {
    var packageSearch = search.create({...});
    var packages = [];
    packageSearch.run().getRange(0, 1000).forEach(function(result) {
        packages.push({
            id: result.id,
            quantity: result.getValue('custrecord_sta_ufp_qty'),
            //...
        });
    });
    return packages;
}
```

#### Address Handling
```javascript
// Old: Different load paths with repeated code
if (loc != '') { var LocRec=nlapiLoadRecord('location',loc); ...}
else if (sub != '') { var SubRec=nlapiLoadRecord('subsidiary',sub); ...}
else { /* different logic */ }

// New: Dedicated function with fallback logic
function getSenderAddress(fulfillmentRec, fulfillmentData, deliveryMethodData) {
    var senderAddr = getLocationAddress(locations[0]);
    if (!senderAddr) senderAddr = getSubsidiaryAddress(subsidiaryId);
    return senderAddr;
}
```

### 6. **Key Improvements for Future Development**

#### Adding New Fields
```javascript
// Before: grep source code, find where used, update manually
// After: Update CONFIG.FIELDS, function automatically uses it

// In CONFIG
FIELDS: {
    NEW_FIELD: 'custbody_new_field_id'  // Add here
}

// In function
var newValue = fulfillmentRec.getValue(CONFIG.FIELDS.NEW_FIELD);
```

#### Adding New Logic
```javascript
// Use existing patterns:
// 1. Data loading function: loadXxxData()
// 2. Transform function: buildXxxObject()
// 3. Main orchestrator: processShipments()
// 4. Call from main entry point

// This keeps code organized and maintainable
```

#### Error Handling
```javascript
// All functions follow pattern:
try {
    // Do work
    return { success: true, data: result };
} catch (e) {
    log.error({ title: 'Failed', details: e.message });
    return { success: false, error: e.message };
}
```

## API Compatibility

### Replaced Functions
| Old Function | Replacement | Notes |
|--------------|-------------|-------|
| `nlapiLoadRecord()` | `record.load()` | module pattern, parameters in object |
| `nlapiSearchRecord()` | `search.create()...run()` | fluent API, better filtering |
| `nlapiLookupField()` | `search.lookupFields()` | cleaner API, same functionality |
| `nlapiSubmitRecord()` | `record.save()` | simpler, more reliable |
| `nlapiRequestURL()` | `https.post()/get()` | proper module, better error handling |
| `nlapiEncrypt()` | `encode.convert()` | proper N/encode module |
| `nlapiLogExecution()` | `log.debug()/error()` | consistent logging |
| `nlapiSetRedirectURL()` | `redirect.toSuitelet()` | cleaner API |

## Version History

| Version | Date | Type | Changes |
|---------|------|------|---------|
| 3.8 | 27 Jan 2025 | SS1.0 | Last legacy version |
| 2.1 | 31 Mar 2026 | SS2.1 | Complete refactor, clean architecture |

## Next Steps for Adding Functionality

1. **Identify what changes**: What new feature/field is needed?
2. **Update CONFIG**: Add necessary field IDs or record types
3. **Create helper function**: `function loadXxxData()` following existing pattern
4. **Update orchestrator**: Modify `buildShipmentData()` to use new data
5. **Test thoroughly**: Especially date/time and address formatting
6. **Document change**: Add version entry and comment in code

## Testing Checklist

- [ ] Package creation from form
- [ ] Shipment sends to nShift API
- [ ] Error handling for missing configuration
- [ ] Return shipment creation
- [ ] Document retrieval and storage
- [ ] Dangerous goods handling
- [ ] Multiple currencies/countries support
- [ ] Performance with large shipments

## Performance Notes

- Use `getRange(0, 1000)` for search results, not pagination
- Cache lookups when possible within same execution
- Governer limits: 10 external requests per deployment

## Configuration Required

Ensure these custom records/fields exist:
- `customrecord_sta_uf_settings` - nShift configuration
- `custbody_sta_uf_deliverymethod` - IF body field
- Various custom records for terms, methods, carriers
- All field IDs in CONFIG.FIELDS must exist

## Support

For questions or issues:
1. Check logs: `log.debug()` and `log.error()` throughout
2. Refer to CONFIG for all IDs
3. Follow existing function patterns for new code
4. Use N/record and N/search modules for data access
