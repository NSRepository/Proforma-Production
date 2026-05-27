/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/search', 'N/ui/serverWidget', 'N/log', 'N/record', 'N/redirect'], 
    (search, ui, log, record, redirect) => {

    const beforeLoad = (scriptContext) => {
        const proformaRec = scriptContext.newRecord;
        const soId = proformaRec.getValue({ fieldId: 'custrecord_tx_proforma_salesorder' });
        if ([scriptContext.UserEventType.CREATE].indexOf(scriptContext.type) >= 0 && scriptContext.request.parameters.cf == 219) {

            log.debug('Creating Fulfillment Selection List');
            const sublist = scriptContext.form.addSublist({
                id: 'custpage_fulfillment_list',
                type: ui.SublistType.LIST,
                label: 'Item Fulfillments'
            });
            sublist.addMarkAllButtons();
            sublist.addField({
                id: 'custpage_select',
                label: 'Select',
                type: ui.FieldType.CHECKBOX
            });
            sublist.addField({
                id: 'tranid',
                label: 'Fulfillment #',
                type: ui.FieldType.TEXT
            });
            sublist.addField({
                id: 'internalid',
                label: 'Internal Id',
                type: ui.FieldType.TEXT
            })
                .updateDisplayType({ displayType: ui.FieldDisplayType.HIDDEN });

            sublist.addField({
                id: 'createdfrom',
                label: 'Sales Order',
                type: ui.FieldType.TEXT
            });

            sublist.addField({
                id: 'customer',
                label: 'Customer',
                type: ui.FieldType.SELECT,
                source: 'customer'
            }).updateDisplayType({ displayType: ui.FieldDisplayType.INLINE });

            sublist.addField({
                id: 'trandate',
                label: 'Date',
                type: ui.FieldType.DATE
            });

            sublist.addField({
                id: 'status',
                label: 'Status',
                type: ui.FieldType.TEXT
            });

            sublist.addField({
                id: 'location',
                label: 'Location',
                type: ui.FieldType.TEXT
            });

            /* =========================
               SEARCH + FILTER
            ========================= */
            
            const filters = [];
            // Always required filters
            filters.push(['mainline', 'is', 'T']);
            /* filters.push('AND');
            filters.push(['status', 'noneof', 'ItemShip:C']); // Exclude Closed Fulfillments
            filters.push('AND');
            filters.push(['status', 'noneof', 'ItemShip:H']); // Exclude Cancelled Fulfillments */
            // Dynamic filters based on URL parameters

            // Ship country (dynamic with default)
            const shipCountry = scriptContext.request.parameters.custrecord_tx_proforma_ship_country || '';
            if (shipCountry) {
                filters.push('AND');
                filters.push(['formulatext: {shipcountry}', 'is', shipCountry]);
            }
            // Customer filter (ONLY if customerId exists)
            const customerId = scriptContext.request.parameters.custrecord_tx_proforma_customer || null;
            if (customerId) {
                filters.push('AND');
                filters.push(['entity', 'anyof', customerId]);
            }
            const currency = scriptContext.request.parameters.custrecord_tx_proforma_if_currency || null;
            if (currency) {
                filters.push('AND');
                filters.push(['currency', 'anyof', currency]);
            }
            const fromDate = scriptContext.request.parameters.custrecord_tx_proforma_if_from_date || null;
            const toDate = scriptContext.request.parameters.custrecord_tx_proforma_if_to_date || null;
            if (fromDate && toDate) {
                filters.push('AND');
                filters.push(['trandate', 'within', fromDate, toDate]);
            } else if (fromDate && !toDate) {
                filters.push('AND');
                filters.push(['trandate', 'onorafter', fromDate]);
            } else if (!fromDate && toDate) {
                filters.push('AND');
                filters.push(['trandate', 'onorbefore', toDate]);
            }
            // Sales Order filter (ONLY if SO exists)
            if (soId) {
                filters.push('AND');
                filters.push(['createdfrom', 'anyof', soId]);
            }
            log.debug('Filters Applied', filters);
            // Create search ONCE
            const fulfillmentSearch = search.create({
                type: search.Type.ITEM_FULFILLMENT,
                filters: filters,
                columns: [
                    search.createColumn({
                        name: 'internalid',
                        sort: search.Sort.DESC
                    }),
                    search.createColumn({ name: 'tranid' }),
                    search.createColumn({ name: 'trandate' }),
                    search.createColumn({ name: 'statusref' }),
                    search.createColumn({ name: 'entity' }),
                    search.createColumn({ name: 'createdfrom' }),
                    search.createColumn({ name: 'location' })
                ]
            });
            var results = fulfillmentSearch.run().getRange({
                start: 0,
                end: 20 // Get first 200 results
            });

            var line = 0;

            results.forEach(function (result) {
                sublist.setSublistValue({
                    id: 'tranid',
                    line: line,
                    value: result.getValue('tranid')
                });

                sublist.setSublistValue({
                    id: 'internalid',
                    line: line,
                    value: result.getValue('internalid')
                });

                if (result.getValue('entity'))
                    sublist.setSublistValue({
                        id: 'customer',
                        line: line,
                        value: result.getValue('entity')
                    });

                sublist.setSublistValue({
                    id: 'trandate',
                    line: line,
                    value: result.getValue('trandate')
                });

                sublist.setSublistValue({
                    id: 'status',
                    line: line,
                    value: result.getText('statusref')
                });

                const location = result.getText('location');
                if (location) {
                    sublist.setSublistValue({
                        id: 'location',
                        line: line,
                        value: location
                    });
                }
                line++;
                return true;
            });
            /* =========================
               CLIENT SCRIPT
            ========================= */
            scriptContext.form.clientScriptModulePath = './proforma_save_print_cs.js';
        }
    }

    /**
     * Function definition to be triggered before record is loaded.
     *
     * @param {Object} scriptContext
     * @param {Record} scriptContext.newRecord - New record
     * @param {Record} scriptContext.oldRecord - Old record
     * @param {string} scriptContext.type - Trigger type
     * @Since 2015.2
     */

    const createJsonHeader = (proformaHeader) => {
        return {
            freight: '', //add freight if added in the custom record
            customerVatNo: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_customer_vat' }) || '',
            customerPo: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_customer_po' }) || '',
            invoiceAddress: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_inv_address' }) || '',
            billAddress: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_ship_address' }) || '',
            yourRef: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_your_ref' }) || '',
            date: proformaHeader.getValue({ fieldId: 'custrecord_tx_proforma_date' }) || ''
        }
    };

    const afterSubmit = (scriptContext) => {
        currentRecord = scriptContext.newRecord;
        log.debug('Current Record', currentRecord);
        const customerId = currentRecord.getValue({ fieldId: 'custrecord_tx_proforma_customer' });
        log.debug('Customer ID in POST', customerId);
        const jsonHeader = createJsonHeader(currentRecord);
        const selectedFulfillments = getSelectedFulfillments(currentRecord);
        const proformaRecords = createProformaRecords(customerId, selectedFulfillments, jsonHeader, scriptContext);
        log.debug('Proforma Records Created', proformaRecords);
    }

    const createProformaRecords = (customerId, selectedFulfillments, jsonHeader, scriptContext) => {
        const proformaRecords = record.load({
            type: scriptContext.newRecord.type,
            id: scriptContext.newRecord.id,
            isDynamic: false
        });
        const dateCreated = new Date();
        try {
            const proformaSearch = search.load({
                id: 'customsearch2416'
            });
            // Filter by Customer
            if (customerId) {
                proformaSearch.filters.push(search.createFilter({
                    name: 'entity',
                    operator: search.Operator.ANYOF,
                    values: [customerId] // Number() not required, NetSuite auto-casts
                }));
            }
            // Filter by Item Fulfillment Internal ID
            proformaSearch.filters.push(search.createFilter({
                name: 'tranid',
                operator: search.Operator.ANYOF,
                values: Array.isArray(selectedFulfillments)
                    ? selectedFulfillments
                    : [selectedFulfillments]
            }));

            // Run the search
            const results = proformaSearch.run().getRange({ start: 0, end: 50 });
            if (!results || results.length === 0) {
                log.debug('No results found for the given criteria.');
            }

            log.debug('Number of Results', results.length);
            try {
                let ctr = 0;
                log.debug('results', results);
                results.map(result => {
                    const itemDescription = result.getValue({ name: 'custitem_tx_pim_tarif_descr', join: 'item', summary: search.Summary.GROUP });
                    const countryOfOrigin = result.getValue({ name: 'custitem_tx_pim_countryoforigin', join: 'item', summary: search.Summary.GROUP });
                    const tariffPIM = result.getValue({ name: 'custitem_tx_tariff_pim', join: 'item', summary: search.Summary.GROUP });
                    const totalFxAmount = result.getValue({ name: 'fxamount', summary: search.Summary.SUM });
                    const totalQuantity = result.getValue({ name: 'quantity', summary: search.Summary.SUM });
                    const totalWeight = result.getValue({ name: 'custcol_tx_line_weight', summary: search.Summary.SUM });
                    const totalPurPriceEUR = result.getValue({ name: 'custcol_tx_orderline_purpriceeur', summary: search.Summary.SUM });
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_tariff_no", ctr, tariffPIM);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_description", ctr, itemDescription);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_origin", ctr, countryOfOrigin);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_net_quantity", ctr, totalQuantity);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_amount", ctr, totalFxAmount);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_weight", ctr, totalWeight);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_price", ctr, totalPurPriceEUR);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_line_fulfillment", ctr, result.getValue({ name: 'internalid', summary: search.Summary.GROUP }));
                    ctr++;
                });
                if (jsonHeader.freight) {
                    const freightAmount = jsonHeader.freight;
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_description", ctr, 'Freight');
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_origin", ctr, '-FRIEGHT-');
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_amount", ctr, freightAmount);
                    proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_price", ctr, freightAmount);
                    //add line with description Freight
                }
            } catch (e) {
                log.error('Error creating child records', e);
                return false;
            }
            proformaRecords.setValue({
                fieldId: 'customform',
                value: 218
            });
            const proformaId = proformaRecords.save();
            log.debug('Proforma PARENT Record Created', proformaId);
            /* record.submitFields({
                type: 'itemfulfillment',
                id: itemFulfillmentId,
                values: {
                    custbody_tx_proforma: proformaId
                }
            }); */
            log.debug('Redirecting to Proforma Record', proformaId);
            redirect.toRecord({
                type: 'customrecord_tx_proforma',
                id: proformaId,
                isEditMode: false // set to true if you want to open in edit mode
            });
        } catch (e) {
            log.debug('Error: ' + e);
            return false;
        }
    };
    const getSelectedFulfillments = (currentRecord) => {
        const lineCount = currentRecord.getLineCount({ sublistId: 'custpage_fulfillment_list' });
        log.debug('Line Count', lineCount);
        const selectedFulfillments = [];
        try {
            for (let i = 0; i < lineCount; i++) {
                const isSelected = currentRecord.getSublistValue({
                    sublistId: 'custpage_fulfillment_list',
                    fieldId: 'custpage_select',
                    line: i
                });
                if (isSelected === 'T') {
                    const fulfillmentId = currentRecord.getSublistValue({
                        sublistId: 'custpage_fulfillment_list',
                        fieldId: 'tranid',
                        line: i
                    });
                    selectedFulfillments.push(fulfillmentId);
                }
            }
            log.debug('Selected Fulfillments', selectedFulfillments);
            return selectedFulfillments;
        } catch (error) {
            log.error('Error in postMethod', error);
        }

    };
    return {
        beforeLoad: beforeLoad,
        afterSubmit: afterSubmit
    };

});