/**
 * Unifaun Packages - nShift Package Management Suitelet
 * 
 * Displays form for packaging and shipment management.
 * Called from SO User Event when Unifaun Packages button is clicked.
 * 
 * Version    Date            Author                 Remarks
 * 1.00       19 Sep 2017     pekka.penttinen
 * 1.1        28 Nov 2017     pekka.penttinen        Better error handling
 * 1.2        14 Mar 2018     pekka.penttinen        Contact role as criteria
 * ...previous versions omitted...
 * 3.8        27 Jan 2025     pekka.penttinen        Location email address
 * 4.0        01 Apr 2026     Senior Dev Refactor    SS2.1 conversion, code cleanup
 * 4.1        01 Apr 2026     Senior Dev             Added nShift connection test
 * 
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */

define([
    'N/record',
    'N/search',
    'N/log',
    'N/https',
    'N/encode'
], function(record, search, log, https, encode) {

    // ============ CONFIGURATION CONSTANTS ============
    
    const CONFIG = {
        RECORD_TYPES: {
            ITEM_FULFILLMENT: 'itemfulfillment',
            SALES_ORDER: 'salesorder',
            CUSTOMER: 'customer',
            LOCATION: 'location',
            SUBSIDIARY: 'subsidiary',
            CONTACT: 'contact'
        },
        
        CUSTOM_RECORDS: {
            SETTINGS: 'customrecord_sta_uf_settings',
            DELIVERY_METHOD: 'customrecord_sta_uf_method',
            DELIVERY_TERM: 'customrecord_sta_uf_deliveryterms',
            CARRIERS: 'customrecord_sta_uf_carriers'
        },
        
        FIELDS: {
            DELIVERY_METHOD: 'custbody_sta_uf_deliverymethod',
            DELIVERY_TERM: 'custbody_sta_uf_deliveryterm',
            LOAN_CUSTOMER: 'custbody_sta_loan_ord_customer',
            ETAIL_ORDER_ID: 'custbody_celigo_etail_order_id'
        }
    };

    // ============ MAIN ENTRY POINTS ============
    
    /**
     * Handle GET requests - Display form for package management
     * @param {Object} context Request context
     * @returns {void}
     */
    function doGet(context) {
        try {
            var tranid = context.request.parameters.custparam_tranid;
            
            if (!tranid) {
                context.response.write('<html><body><h2>Error: No Fulfillment ID provided</h2></body></html>');
                return;
            }

            var ffrec = record.load({
                type: CONFIG.RECORD_TYPES.ITEM_FULFILLMENT,
                id: tranid
            });
            
            var deliverymethod = ffrec.getValue(CONFIG.FIELDS.DELIVERY_METHOD) || '';
            var deliverymethodtxt = ffrec.getText(CONFIG.FIELDS.DELIVERY_METHOD) || '';
            
            var deliveryterm = ffrec.getValue(CONFIG.FIELDS.DELIVERY_TERM) || '';
            var deliverytermtxt = ffrec.getText(CONFIG.FIELDS.DELIVERY_TERM) || '';
            
            var sub = ffrec.getValue('subsidiary') || '';
            
            // Get contact details
            var d_entity = ffrec.getValue('entity') || '';
            var d_contact = '';
            var d_email = '';
            var d_phone = '';
            var d_mobilephone = '';
            var d_addrphone = ffrec.getValue('shipphone') || '';
            
            var etail_order_id = ffrec.getValue(CONFIG.FIELDS.ETAIL_ORDER_ID) || '';
            log.debug({ title: 'etail_order_id', details: etail_order_id });
            
            // Handle Transfer Order - get entity from loan customer field
            if (isEmpty(d_entity)) {
                d_entity = ffrec.getValue(CONFIG.FIELDS.LOAN_CUSTOMER) || '';
                
                if (!isEmpty(d_entity)) {
                    var cusrec = record.load({
                        type: CONFIG.RECORD_TYPES.CUSTOMER,
                        id: d_entity
                    });
                    
                    if (isEmpty(deliverymethod)) {
                        deliverymethod = cusrec.getValue('custentity_sta_uf_deliverymethod') || '';
                        deliverymethodtxt = cusrec.getText('custentity_sta_uf_deliverymethod') || '';
                    }
                    
                    if (isEmpty(deliveryterm)) {
                        deliveryterm = cusrec.getValue('custentity_sta_uf_deliveryterm') || '';
                        deliverytermtxt = cusrec.getText('custentity_sta_uf_deliveryterm') || '';
                    }
                }
            }
            
            // Get nShift settings for contact category
            var category = '';
            var settingsSearch = search.create({
                type: CONFIG.CUSTOM_RECORDS.SETTINGS,
                filters: [['isinactive', 'is', 'F']],
                columns: ['custrecord_sta_uf_contact_category']
            });
            
            var settingsResults = settingsSearch.run().getRange(0, 1);
            if (settingsResults && settingsResults.length > 0) {
                category = settingsResults[0].getValue('custrecord_sta_uf_contact_category') || '1';
            } else {
                category = '1';
            }
            
            // Get contact info
            if (!isEmpty(d_entity)) {
                var d_createdfrom = ffrec.getValue('createdfrom') || '';
                var yourref = '';
                
                if (!isEmpty(d_createdfrom)) {
                    try {
                        yourref = search.lookupFields({
                            type: CONFIG.RECORD_TYPES.SALES_ORDER,
                            id: d_createdfrom,
                            columns: ['custbody_sta_nord_yourref']
                        })['custbody_sta_nord_yourref'] || '';
                    } catch (e) {
                        // Field may not exist, continue
                    }
                }
                
                // Search for contact
                var contactFilters = [];
                if (!isEmpty(yourref)) {
                    contactFilters.push(['internalidnumber', 'equalto', yourref]);
                } else {
                    contactFilters.push(['company', 'anyOf', d_entity]);
                    if (!isEmpty(category)) {
                        contactFilters.push('AND');
                        contactFilters.push(['category', 'anyOf', category]);
                    }
                }
                
                var contactSearch = search.create({
                    type: CONFIG.RECORD_TYPES.CONTACT,
                    filters: contactFilters,
                    columns: ['phone', 'email', 'mobilephone']
                });
                
                var contactResults = contactSearch.run().getRange(0, 1);
                if (contactResults && contactResults.length > 0) {
                    d_phone = contactResults[0].getValue('phone') || '';
                    d_email = contactResults[0].getValue('email') || '';
                    d_mobilephone = contactResults[0].getValue('mobilephone') || '';
                }
                
                // If no email from contact, try customer
                if (isEmpty(d_email)) {
                    try {
                        d_email = search.lookupFields({
                            type: CONFIG.RECORD_TYPES.CUSTOMER,
                            id: d_entity,
                            columns: ['email']
                        })['email'] || '';
                    } catch (e) {
                        // Field may not exist
                    }
                }
            }
            
            // Get sender phone/email
            var s_addrphone = '';
            var s_email = '';
            
            if (!isEmpty(deliverymethod)) {
                try {
                    var dmrec = record.load({
                        type: CONFIG.CUSTOM_RECORDS.DELIVERY_METHOD,
                        id: deliverymethod
                    });
                    var carrier = dmrec.getValue('custrecord_sta_ufm_carrier') || '';
                    
                    if (!isEmpty(carrier)) {
                        var carec = record.load({
                            type: CONFIG.CUSTOM_RECORDS.CARRIERS,
                            id: carrier
                        });
                        s_addrphone = carec.getValue('custrecord_sta_ufca_phone') || '';
                    }
                } catch (e) {
                    log.warn({ title: 'Error loading delivery method', details: e.message });
                }
            }
            
            // Get location details if not found yet
            var loc = '';
            var lineCount = ffrec.getLineCount({ sublistId: 'item' });
            for (var i = 0; i < lineCount; i++) {
                var lineloc = ffrec.getSublistValue({
                    sublistId: 'item',
                    fieldId: 'location',
                    line: i
                }) || '';
                
                if (!isEmpty(lineloc)) {
                    loc = lineloc;
                    break;
                }
            }
            
            if (!isEmpty(loc) && isEmpty(s_addrphone)) {
                try {
                    var LocRec = record.load({
                        type: CONFIG.RECORD_TYPES.LOCATION,
                        id: loc
                    });
                    s_addrphone = LocRec.getValue('addrphone') || '';
                    s_email = LocRec.getValue('custrecord_sta_location_email') || '';
                } catch (e) {
                    log.warn({ title: 'Error loading location', details: e.message });
                }
            }
            
            // Fallback to subsidiary
            if (isEmpty(s_addrphone)) {
                try {
                    var SubRec = record.load({
                        type: CONFIG.RECORD_TYPES.SUBSIDIARY,
                        id: sub
                    });
                    s_addrphone = SubRec.getValue('addrphone') || '';
                } catch (e) {
                    log.warn({ title: 'Error loading subsidiary', details: e.message });
                }
            }
            
            // Validation
            if (isEmpty(deliverymethod)) {
                renderErrorMessage(context, 'There is no delivery method defined.');
                return;
            }
            
            // Load delivery methods and terms for dropdowns
            var deliveryMethods = loadDeliveryMethods(sub);
            var deliveryTerms = loadDeliveryTerms();
            
            // Render the form
            renderForm(context, {
                tranid: tranid,
                sub: sub,
                deliverymethod: deliverymethod,
                deliverymethodtxt: deliverymethodtxt,
                deliveryterm: deliveryterm,
                deliverytermtxt: deliverytermtxt,
                d_email: d_email,
                d_addrphone: d_addrphone,
                d_mobilephone: d_mobilephone,
                d_phone: d_phone,
                s_addrphone: s_addrphone,
                s_email: s_email,
                etail_order_id: etail_order_id,
                deliveryMethods: deliveryMethods,
                deliveryTerms: deliveryTerms
            });
            
        } catch (e) {
            log.error({ title: 'Error in doGet', details: e.name + ': ' + e.message });
            context.response.write('<html><body><h2>Error</h2><p>' + e.message + '</p></body></html>');
        }
    }

    /**
     * Handle form submission - Test nShift connection or process form
     * @param {Object} context Request context
     * @returns {void}
     */
    function doPost(context) {
        try {
            var action = context.request.parameters.action || '';
            
            if (action === 'test_connection') {
                var result = testNShiftConnection();
                
                if (result.success) {
                    context.response.write('<html><body style="font-family: Arial; margin: 40px; text-align: center;"><h2 style="color: #00cc00;">✓ Connection Successful!</h2><p style="font-size: 16px;">Connected to nShift API successfully!</p><p><strong>Status:</strong> ' + result.status + '</p><button onclick="window.close();" style="padding: 10px 20px; background: #0066cc; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Close</button></body></html>');
                } else {
                    context.response.write('<html><body style="font-family: Arial; margin: 40px; text-align: center;"><h2 style="color: #cc0000;">✗ Connection Failed</h2><p style="font-size: 16px; color: #333;"><strong>Error:</strong> ' + result.error + '</p><button onclick="window.close();" style="padding: 10px 20px; background: #666; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Close</button></body></html>');
                }
            }
        } catch (e) {
            log.error({ title: 'Error in doPost', details: e.message });
            context.response.write('<html><body style="font-family: Arial; margin: 40px;"><h2 style="color: #cc0000;">Error</h2><p>' + e.message + '</p></body></html>');
        }
    }
    
    /**
     * Test nShift API connection
     * @returns {Object} Result with success flag and status/error
     */
    function testNShiftConnection() {
        try {
            var settingsSearch = search.create({
                type: CONFIG.CUSTOM_RECORDS.SETTINGS,
                filters: [['isinactive', 'is', 'F']],
                columns: ['custrecord_sta_ufs_userid', 'custrecord_sta_ufs_secret']
            });
            
            var settingsResults = settingsSearch.run().getRange(0, 1);
            if (!settingsResults || settingsResults.length === 0) {
                return { success: false, error: 'nShift settings not found. Please configure settings first.' };
            }
            
            var userid = settingsResults[0].getValue('custrecord_sta_ufs_userid') || '';
            var secret = settingsResults[0].getValue('custrecord_sta_ufs_secret') || '';
            
            if (!userid || !secret) {
                return { success: false, error: 'nShift credentials are missing. Please verify userid and password.' };
            }
            
            var headers = {
                'Accept': 'application/json',
                'Content-Type': 'application/json;charset=UTF-8',
                'Authorization': 'Basic ' + encodeCredentials(userid, secret)
            };
            
            log.debug({ title: 'Testing nShift connection', details: 'Connecting to API...' });
            
            var response = https.get({
                url: 'https://api.unifaun.com/rs-extapi/v1/shipments?limit=1',
                headers: headers
            });
            
            log.debug({ title: 'nShift Test Response', details: 'Status Code: ' + response.code });
            
            if (response.code === 200) {
                return { success: true, status: 'API connection successful (HTTP 200)' };
            } else if (response.code === 401) {
                return { success: false, error: 'Authentication failed (HTTP 401). Please verify credentials.' };
            } else {
                return { success: false, error: 'API returned status code ' + response.code };
            }
            
        } catch (e) {
            log.error({ title: 'Error testing nShift connection', details: e.message });
            return { success: false, error: 'Connection error: ' + e.message };
        }
    }
    
    /**
     * Encode Basic Auth credentials
     * @param {String} userid User ID
     * @param {String} secret Secret/password
     * @returns {String} Base64 encoded credentials
     */
    function encodeCredentials(userid, secret) {
        return encode.convert({
            string: userid + ':' + secret,
            inputEncoding: encode.Encoding.UTF_8,
            outputEncoding: encode.Encoding.BASE_64
        });
    }

    // ============ HELPER FUNCTIONS ============
    
    /**
     * Check if value is empty
     * @param {*} value Value to check
     * @returns {Boolean} True if empty
     */
    function isEmpty(value) {
        return value === '' || value === null || value === undefined;
    }
    
    /**
     * Load delivery methods for subsidiary
     * @param {String} subsidiaryId Subsidiary ID
     * @returns {Array} Array of delivery methods
     */
    function loadDeliveryMethods(subsidiaryId) {
        try {
            var methods = [];
            var searchObj = search.create({
                type: CONFIG.CUSTOM_RECORDS.DELIVERY_METHOD,
                filters: [
                    ['isinactive', 'is', 'F'],
                    'AND',
                    ['custrecord_sta_ufm_subsidiary', 'anyOf', subsidiaryId]
                ],
                columns: ['internalid', 'name']
            });
            
            var results = searchObj.run().getRange(0, 1000);
            results.forEach(function(result) {
                methods.push({
                    id: result.id,
                    name: result.getValue('name')
                });
            });
            
            return methods;
        } catch (e) {
            log.warn({ title: 'Error loading delivery methods', details: e.message });
            return [];
        }
    }
    
    /**
     * Load delivery terms
     * @returns {Array} Array of delivery terms
     */
    function loadDeliveryTerms() {
        try {
            var terms = [];
            var searchObj = search.create({
                type: CONFIG.CUSTOM_RECORDS.DELIVERY_TERM,
                filters: [['isinactive', 'is', 'F']],
                columns: ['internalid', 'name']
            });
            
            var results = searchObj.run().getRange(0, 1000);
            results.forEach(function(result) {
                terms.push({
                    id: result.id,
                    name: result.getValue('name')
                });
            });
            
            return terms;
        } catch (e) {
            log.warn({ title: 'Error loading delivery terms', details: e.message });
            return [];
        }
    }
    
    /**
     * Render error message
     * @param {Object} context Request context
     * @param {String} message Error message
     */
    function renderErrorMessage(context, message) {
        var html = '<!DOCTYPE html>\n<html>\n<head>\n';
        html += '<meta charset="UTF-8">\n';
        html += '<title>Unifaun Packages - Error</title>\n';
        html += '</head>\n<body>\n';
        html += '<h2>Error</h2>\n';
        html += '<p>' + message + '</p>\n';
        html += '<button onclick="window.close();">Close</button>\n';
        html += '</body>\n</html>\n';
        context.response.write(html);
    }
    
    /**
     * Render the package management form
     * @param {Object} context Request context
     * @param {Object} data Form data
     */
    function renderForm(context, data) {
        var html = '<!DOCTYPE html>\n<html>\n<head>\n';
        html += '<meta charset="UTF-8">\n';
        html += '<title>Unifaun Packages</title>\n';
        html += '<style>\n';
        html += 'body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }\n';
        html += 'form { background: white; padding: 20px; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); max-width: 700px; }\n';
        html += 'h2 { color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px; }\n';
        html += '.form-row { display: flex; gap: 20px; margin-bottom: 15px; }\n';
        html += '.form-group { flex: 1; }\n';
        html += '.form-group-full { margin-bottom: 15px; }\n';
        html += 'label { display: block; margin-bottom: 5px; font-weight: bold; color: #333; font-size: 13px; }\n';
        html += 'input, select { width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 13px; box-sizing: border-box; }\n';
        html += 'input:disabled, select:disabled { background-color: #f0f0f0; }\n';
        html += 'input:focus, select:focus { outline: none; border-color: #0066cc; box-shadow: 0 0 4px rgba(0,102,204,0.3); }\n';
        html += '.checkbox-group { display: flex; align-items: center; gap: 5px; margin-bottom: 10px; }\n';
        html += '.checkbox-group input { width: auto; }\n';
        html += '.button-group { display: flex; gap: 10px; margin-top: 20px; }\n';
        html += 'button { padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold; }\n';
        html += '.btn-submit { background: #0066cc; color: white; }\n';
        html += '.btn-submit:hover { background: #0052a3; }\n';
        html += '.btn-cancel { background: #666; color: white; }\n';
        html += '.btn-cancel:hover { background: #555; }\n';
        html += '.btn-test { background: #ff9800; color: white; flex: 1; }\n';
        html += '.btn-test:hover { background: #e68900; }\n';
        html += '</style>\n';
        html += '</head>\n<body>\n';
        
        html += '<h2>Add New Packages</h2>\n';
        
        html += '<form method="POST" action="">\n';
        
        // Hidden fields
        html += '<input type="hidden" name="custpage_send" value="T">\n';
        html += '<input type="hidden" name="custpage_subsidiary" value="' + data.sub + '">\n';
        html += '<input type="hidden" name="custpage_fulfillment" value="' + data.tranid + '">\n';
        html += '<input type="hidden" name="custpage_carrier" value="">\n';
        
        // Delivery Term
        html += '<div class="form-group-full">\n';
        html += '<label>Delivery Term</label>\n';
        html += '<input type="text" value="' + data.deliverytermtxt + '" disabled>\n';
        html += '<input type="hidden" name="custpage_deliveryterm" value="' + data.deliveryterm + '">\n';
        html += '</div>\n';
        
        // Delivery Method
        html += '<div class="form-group-full">\n';
        html += '<label>Delivery Method</label>\n';
        html += '<input type="text" value="' + data.deliverymethodtxt + '" disabled>\n';
        html += '<input type="hidden" name="custpage_deliverymethod" value="' + data.deliverymethod + '">\n';
        html += '</div>\n';
        
        // Email and Phone (side by side)
        html += '<div class="form-row">\n';
        html += '<div class="form-group">\n';
        html += '<label>Email</label>\n';
        html += '<input type="email" name="custpage_email" value="' + (data.d_email || '') + '">\n';
        html += '</div>\n';
        html += '<div class="form-group">\n';
        html += '<label>Phone</label>\n';
        html += '<input type="tel" name="custpage_phone" value="' + (data.d_addrphone || data.d_mobilephone || data.d_phone || '') + '">\n';
        html += '</div>\n';
        html += '</div>\n';
        
        // Sender Phone and Email (side by side)
        html += '<div class="form-row">\n';
        html += '<div class="form-group">\n';
        html += '<label>Sender Phone</label>\n';
        html += '<input type="tel" name="custpage_sphone" value="' + (data.s_addrphone || '') + '">\n';
        html += '</div>\n';
        html += '<div class="form-group">\n';
        html += '<label>Sender Email</label>\n';
        html += '<input type="email" name="custpage_semail" value="' + (data.s_email || '') + '">\n';
        html += '</div>\n';
        html += '</div>\n';
        
        // Delivery options
        html += '<div class="form-group-full">\n';
        html += '<div class="checkbox-group">\n';
        html += '<input type="checkbox" id="onlyreturnshipment" name="custpage_onlyreturnshipment" value="T">\n';
        html += '<label for="onlyreturnshipment" style="margin-bottom: 0;">Create only return shipment</label>\n';
        html += '</div>\n';
        html += '</div>\n';
        
        html += '<div class="form-group-full">\n';
        html += '<div class="checkbox-group">\n';
        var returnChecked = !isEmpty(data.etail_order_id) ? ' checked' : '';
        html += '<input type="checkbox" id="returnshipment" name="custpage_returnshipment" value="T"' + returnChecked + '>\n';
        html += '<label for="returnshipment" style="margin-bottom: 0;">Return shipment</label>\n';
        html += '</div>\n';
        html += '</div>\n';
        
        // Return shipment options (conditional)
        html += '<div class="form-group-full">\n';
        html += '<label>Delivery Term for Return</label>\n';
        html += '<select name="custpage_deliverytermr">\n';
        html += '<option value="">-- Select --</option>\n';
        data.deliveryTerms.forEach(function(term) {
            html += '<option value="' + term.id + '">' + term.name + '</option>\n';
        });
        html += '</select>\n';
        html += '</div>\n';
        
        html += '<div class="form-group-full">\n';
        html += '<label>Delivery Method for Return</label>\n';
        html += '<select name="custpage_deliverymethodr">\n';
        html += '<option value="">-- Select --</option>\n';
        data.deliveryMethods.forEach(function(method) {
            html += '<option value="' + method.id + '">' + method.name + '</option>\n';
        });
        html += '</select>\n';
        html += '</div>\n';
        
        html += '<div class="form-group-full">\n';
        html += '<label>Return to Location</label>\n';
        html += '<select name="custpage_locationr">\n';
        html += '<option value="">-- Select --</option>\n';
        html += '</select>\n';
        html += '</div>\n';
        
        // Buttons
        html += '<div class="button-group">\n';
        html += '<button type="submit" class="btn-test" name="action" value="test_connection">Test nShift Connection</button>\n';
        html += '<button type="submit" class="btn-submit">Save</button>\n';
        html += '<button type="button" class="btn-cancel" onclick="window.close();">Cancel</button>\n';
        html += '</div>\n';
        
        html += '</form>\n';
        html += '</body>\n</html>\n';
        
        context.response.write(html);
    }

    // ============ MODULE EXPORTS ============
    
    return {
        doGet: doGet,
        doPost: doPost
    };
});