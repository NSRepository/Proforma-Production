# Quick Reference - Adding Features to Unifaun Package Script

## Standard Patterns

### Pattern 1: Adding a New Custom Field

```javascript
// 1. Add to CONFIG.FIELDS
const CONFIG = {
    FIELDS: {
        // ...existing fields...
        CUSTOM_REFERENCE: 'custbody_my_custom_field'
    }
};

// 2. Load the value in data loading function
function loadFulfillmentData(fulfillmentRec) {
    return {
        // ...existing fields...
        customReference: fulfillmentRec.getValue(CONFIG.FIELDS.CUSTOM_REFERENCE)
    };
}

// 3. Use it in your processing
function processShipments(fulfillmentRec, formData, settings, context) {
    var fulfillmentData = loadFulfillmentData(fulfillmentRec);
    var customRef = fulfillmentData.customReference; // Use it here
}
```

### Pattern 2: Adding a New Data Loader

```javascript
/**
 * Load custom data from specific record type
 * @param {String} recordId Record ID to load
 * @returns {Object} Data object
 */
function loadCustomData(recordId) {
    try {
        if (isEmpty(recordId)) return {};
        
        var result = search.lookupFields({
            type: 'customrecord_my_custom',  // or CONFIG.CUSTOM_RECORDS.MY_CUSTOM
            id: recordId,
            columns: [
                'custrecord_field1',
                'custrecord_field2'
            ]
        });
        
        return {
            field1: result['custrecord_field1'] ? result['custrecord_field1'][0] : '',
            field2: result['custrecord_field2'] ? result['custrecord_field2'][0] : ''
        };
    } catch (e) {
        log.warn({ 
            title: 'Error loading custom data', 
            details: e.message 
        });
        return {};
    }
}
```

### Pattern 3: Modifying API Payload

```javascript
function buildShipmentData(fulfillmentRec, fulfillmentData, formData, packages) {
    try {
        // Load your new data
        var customData = loadCustomData(fulfillmentData.id);
        
        // Build or modify shipment payload
        var shipment = {
            // ...existing fields...
            
            // Add your new field to the payload
            customField: customData.field1,
            
            // Or add conditional logic
            customAddons: customData.field2 ? [{id: customData.field2}] : []
        };
        
        return shipment;
    } catch (e) {
        log.error({ title: 'Error building shipment data', details: e.message });
        return {};
    }
}
```

### Pattern 4: Adding Form Parameters

```javascript
// In doPost function, add new parameter
function doPost(request, response) {
    try {
        var formData = {
            fulfillmentId: request.getParameter('custpage_fulfillment'),
            subsidiaryId: request.getParameter('custpage_subsidiary'),
            // Add your new parameter
            myNewParameter: request.getParameter('custpage_mynewparam')
        };
        
        // Pass it through to your processing function
        var result = processShipments(fulfillmentRec, formData, settings, context);
    } catch (e) {
        // ...error handling...
    }
}
```

### Pattern 5: Adding New API Call

```javascript
function callNewService(data, settings) {
    try {
        var headers = {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + settings.apiToken  // or your auth
        };
        
        var url = 'https://api.newservice.com/v1/endpoint';
        var payload = JSON.stringify(data);
        
        log.debug({ title: 'Calling new service', details: payload });
        
        var response = https.post({
            url: url,
            headers: headers,
            body: payload
        });
        
        var statusCode = response.code;
        var body = response.body;
        
        if (statusCode === 200 || statusCode === 201) {
            return { success: true, data: JSON.parse(body) };
        } else {
            return { 
                success: false, 
                error: 'Service error: ' + statusCode 
            };
        }
    } catch (e) {
        log.error({ title: 'Error calling service', details: e.message });
        return { success: false, error: e.message };
    }
}
```

### Pattern 6: Conditional Logic with Feature Flag

```javascript
// Add to CONFIG
const CONFIG = {
    FEATURES: {
        SEND_TO_NEW_SERVICE: true,
        USE_ADVANCED_PRICING: false
    }
};

// Use in your code
function processShipments(fulfillmentRec, formData, settings, context) {
    try {
        // ...existing logic...
        
        if (CONFIG.FEATURES.SEND_TO_NEW_SERVICE) {
            var newServiceResult = callNewService(data, settings);
            if (!newServiceResult.success) {
                return { success: false, error: newServiceResult.error };
            }
        }
        
        return { success: true };
    } catch (e) {
        // ...error handling...
    }
}
```

### Pattern 7: Transform Data for External API

```javascript
function transformDataForExternalApi(fulfillmentData, packages) {
    try {
        // Map internal structure to external API format
        var transformed = {
            // External API field names
            shipmentId: fulfillmentData.tranId,
            items: packages.map(function(pkg) {
                return {
                    sku: pkg.packageCode,
                    quantity: pkg.quantity,
                    weight: pkg.grossWeight
                };
            }),
            addressInfo: {
                street: fulfillmentData.shipAddress1,
                zip: fulfillmentData.shipZip,
                city: fulfillmentData.shipCity
            }
        };
        
        return transformed;
    } catch (e) {
        log.error({ title: 'Error transforming data', details: e.message });
        return null;
    }
}
```

### Pattern 8: Validate Required Fields

```javascript
function validateShipmentData(fulfillmentData, formData) {
    var errors = [];
    
    // Check required fields
    if (isEmpty(fulfillmentData.deliveryMethod)) {
        errors.push('Delivery method is required');
    }
    
    if (isEmpty(formData.senderPhone)) {
        errors.push('Sender phone number is required');
    }
    
    if (isEmpty(fulfillmentData.shipCountry)) {
        errors.push('Receiver country is required');
    }
    
    if (errors.length > 0) {
        redirectWithError(errors.join('; '));
        return false;
    }
    
    return true;
}

// Call from doPost
function doPost(request, response) {
    try {
        // ...existing code...
        
        if (!validateShipmentData(fulfillmentData, formData)) {
            return;  // Redirect already called on error
        }
        
        // Continue processing...
    } catch (e) {
        // ...error handling...
    }
}
```

## Common Tasks

### Task: Add a new delivery method setting

```javascript
// 1. Update CONFIG
CONFIG.CUSTOM_RECORDS.DELIVERY_METHOD

// 2. Check field IDs and add to loadDeliveryMethodData()
function loadDeliveryMethodData(deliveryMethodId) {
    var result = search.lookupFields({
        type: CONFIG.CUSTOM_RECORDS.DELIVERY_METHOD,
        id: deliveryMethodId,
        columns: [
            'custrecord_sta_ufm_carrier',
            'custrecord_sta_ufm_agreementno',
            // ADD YOUR NEW FIELD HERE
            'custrecord_sta_ufm_mynewfield'
        ]
    });
    
    return {
        // ...existing fields...
        myNewField: result['custrecord_sta_ufm_mynewfield'][0] || ''
    };
}

// 3. Use in buildShipmentData()
var deliveryMethodData = loadDeliveryMethodData(fulfillmentData.deliveryMethod);
shipment.myNewField = deliveryMethodData.myNewField;
```

### Task: Add debug logging

```javascript
// Instead of:
nlapiLogExecution('debug', 'Variable:' + someVar);

// Use:
log.debug({ 
    title: 'Processing shipment',
    details: JSON.stringify({
        fulfillmentId: fulfillmentId,
        carrier: carrier,
        packages: packages.length
    })
});

// For error logging:
log.error({ 
    title: 'Failed to save package',
    details: 'Record: customrecord_sta_uf_package, Error: ' + e.message
});
```

### Task: Add new record type

```javascript
// 1. Add to CONFIG
const CONFIG = {
    RECORD_TYPES: {
        MY_CUSTOM_TYPE: 'customrecord_my_type'
    }
};

// 2. Create data loader
function loadMyTypeData(recordId) {
    try {
        var result = search.lookupFields({
            type: CONFIG.RECORD_TYPES.MY_CUSTOM_TYPE,
            id: recordId,
            columns: ['field1', 'field2']
        });
        return {
            field1: result['field1'] ? result['field1'][0] : '',
            field2: result['field2'] ? result['field2'][0] : ''
        };
    } catch (e) {
        log.warn({ title: 'Error loading my type', details: e.message });
        return {};
    }
}

// 3. Use where needed
var myData = loadMyTypeData(someId);
```

## Debugging Tips

### Enable Detailed Logging
```javascript
// Add at top of doPost
log.debug({ 
    title: 'Entry parameters',
    details: JSON.stringify({
        method: request.getMethod(),
        params: request.parameters
    })
});

// Log at each step
log.debug({ title: 'Step 1: Loaded settings', details: JSON.stringify(settings) });
log.debug({ title: 'Step 2: Created shipment', details: JSON.stringify(shipment) });
```

### Check Response
```javascript
var response = https.post({ url: url, headers: headers, body: payload });
log.debug({ 
    title: 'API Response',
    details: 'Code: ' + response.code + ', Body: ' + response.body
});
```

### Execution Context
```javascript
var context = runtime.getCurrentContext();
log.debug({
    title: 'Execution Context',
    details: 'User: ' + context.user + ', Environment: ' + context.environment
});
```

## Testing Patterns

```javascript
// Create test data
var testShipment = {
    sender: { name: 'Test Sender', country: 'SE' },
    receiver: { name: 'Test Receiver', country: 'NO' },
    parcels: [{ copies: 1, packageCode: 'TEST' }]
};

// Test the transform
var transformed = transformDataForExternalApi(testShipment);
log.debug({ title: 'Transformed', details: JSON.stringify(transformed) });

// Verify structure
if (!transformed.shipmentId) {
    log.error({ title: 'Validation failed', details: 'Missing shipmentId' });
}
```

## Performance Optimization

```javascript
// GOOD: Batch operations
var results = search.create({...}).run().getRange(0, 1000);
results.forEach(function(result) {
    // Process batch
});

// AVOID: Looping with individual loads
for (var i = 0; i < ids.length; i++) {
    var rec = record.load({...});  // Too many calls!
}

// GOOD: Use search.lookupFields for single lookups
var field = search.lookupFields({...});

// Monitor Governor
log.debug({ 
    title: 'Governor Usage',
    details: 'Requests: ' + context.getRemainingUsage()
});
```
