/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/record', 'N/search', 'N/url', 'N/ui/serverWidget', 'N/log', 'N/redirect'],
    (record, search, url, ui, log, redirect) => {

        const getMethod = (context) => {
            const { request, response } = context;
            const customerId = request.parameters.customer || '';
            log.debug('Request Method', request.method);
            const form = ui.createForm({
                title: 'Proforma'
            });
            /* =========================
               FIELD GROUPS
            ========================= */
            const filterGroup = form.addFieldGroup({
                id: 'custpage_filter_group',
                label: 'Filter Information'
            });
            const headerGroup = form.addFieldGroup({
                id: 'custpage_hearder_group',
                label: 'Header Information'
            });
            const addressGroup = form.addFieldGroup({
                id: 'custpage_address_group',
                label: 'Address Information'
            });
            
            /* =========================
               SUBMIT BUTTON
            ========================= */
            form.addSubmitButton({
                label: 'Generate'
            });
            /* =========================
               Search Filter Customer
            ========================= */
            const customerField = form.addField({
                id: 'custpage_customer',
                type: ui.FieldType.SELECT,
                label: 'Customer',
                source: 'customer',
                container: 'custpage_filter_group'
            });
            customerField.defaultValue = customerId;
            /* =========================
               HEADER FIELD
            ========================= */
            const freight = form.addField({
                id: 'custpage_freight',
                type: ui.FieldType.TEXT,
                label: 'Freight',
                container: 'custpage_hearder_group'
            });
            const customervatNo = form.addField({
                id: 'custpage_vat_no',
                type: ui.FieldType.TEXT,
                label: 'VAT No',
                container: 'custpage_hearder_group'
            });
            const customerPO = form.addField({
                id: 'custpage_po',
                type: ui.FieldType.TEXT,
                label: 'PO',
                container: 'custpage_hearder_group'
            });

            const customerCurrency = form.addField({
                id: 'custpage_currency',
                type: ui.FieldType.SELECT,
                label: 'Currency',
                source: 'currency',
                container: 'custpage_hearder_group'
            }).defaultValue = '1'; // USD as default
            /* =========================
               ADDRESSES
            ========================= */
            const invoiceAddress = form.addField({
                id: 'custpage_invoice_address',
                type: ui.FieldType.TEXTAREA,
                label: 'Invoice Address',
                container: 'custpage_address_group'
            });
            const billAddress = form.addField({
                id: 'custpage_bill_address',
                type: ui.FieldType.TEXTAREA,
                label: 'Billing Address',
                container: 'custpage_address_group'
            });
            /* =========================
               SUBLIST
            ========================= */
            const sublist = form.addSublist({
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
            });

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

            sublist.addField({
                id: 'createdfrom',
                label: 'Sales Order',
                type: ui.FieldType.TEXT
            });

            /* =========================
               SEARCH + FILTER
            ========================= */
            let fulfillmentSearch;
            const PAGE_SIZE = 20;
            const pageIndex = Number(request.parameters.page) || 0;

            if (customerId) {
                fulfillmentSearch = search.create({
                    type: search.Type.ITEM_FULFILLMENT,
                    filters: [
                        ['entity', 'anyof', customerId],
                        'AND',
                        ['mainline', 'is', 'T'] 
                    ],
                    columns: [
                        search.createColumn({ name: 'internalid' }),
                        search.createColumn({ name: 'tranid' }),
                        search.createColumn({ name: 'trandate' }),
                        search.createColumn({ name: 'statusref' }),
                        search.createColumn({ name: 'entity' }),
                        search.createColumn({ name: 'createdfrom' }),
                        search.createColumn({ name: 'location' })
                    ]
                });
            } else {
                fulfillmentSearch = search.create({
                    type: search.Type.ITEM_FULFILLMENT,
                    filters: [
                        ['mainline', 'is', 'T']
                    ],
                    columns: [
                         search.createColumn({
                            name: 'internalid',
                            sort: search.Sort.DESC
                        }),
                        //search.createColumn({ name: 'internalid' }),
                        search.createColumn({ name: 'tranid' }),
                        search.createColumn({ name: 'trandate' }),
                        search.createColumn({ name: 'statusref' }),
                        search.createColumn({ name: 'entity' }),
                        search.createColumn({ name: 'createdfrom' }),
                        search.createColumn({ name: 'location' })
                    ]
                });
            }

            const results = fulfillmentSearch.run().getRange({
                start: 0,
                end: 2 // Get first 200 results
            });

            let line = 0;

            results.forEach(result => {

                sublist.setSublistValue({
                    id: 'tranid',
                    line,
                    value: result.getValue('tranid')
                });

                sublist.setSublistValue({
                    id: 'internalid',
                    line,
                    value: result.getValue('internalid').toString()
                });

                sublist.setSublistValue({
                    id: 'trandate',
                    line,
                    value: result.getValue('trandate')
                });

                sublist.setSublistValue({
                    id: 'status',
                    line,
                    value: result.getText('statusref')
                });

                const location = result.getText('location');
                if (location) {
                    sublist.setSublistValue({
                        id: 'location',
                        line,
                        value: location
                    });
                }

                const createdFrom = result.getText('createdfrom');
                if (createdFrom) {
                    sublist.setSublistValue({
                        id: 'createdfrom',
                        line,
                        value: createdFrom
                    });
                }

                line++;
            });
            /* =========================
               CLIENT SCRIPT
            ========================= */
            form.clientScriptModulePath = './proforma_fulfillment_customer_cs.js';

            response.writePage(form);
        };
        const postMethod = (context) => {
            const { request, response } = context;
            const lineCount = request.getLineCount({ group: 'custpage_fulfillment_list' });
            log.debug('Line Count', lineCount);
            const selectedFulfillments = [];
            try {
                for (let i = 0; i < lineCount; i++) {
                    const isSelected = request.getSublistValue({
                        group: 'custpage_fulfillment_list',
                        name: 'custpage_select',
                        line: i
                    });
                    if (isSelected === 'T') {
                        const fulfillmentId = request.getSublistValue({
                            group: 'custpage_fulfillment_list',
                            name: 'internalid',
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
        const createProformaRecords = (customerId, selectedFulfillments, jsonHeader) => {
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
                    name: 'internalid',
                    operator: search.Operator.ANYOF,
                    values: Array.isArray(selectedFulfillments)
                        ? selectedFulfillments
                        : [selectedFulfillments]
                }));

                // Run the search
                const results = proformaSearch.run().getRange({ start: 0, end: 50 });
                log.debug('Search Results', results);
                if (!results || results.length === 0) {
                    response.write('No records found');
                    return;
                }
                log.debug('Number of Results', results.length);
                // Create Proforma Record
                let customerAddress = ''; //getCustomerAddress(customerId);
                const proformaRecords = record.create({
                    type: 'customrecord_tx_proforma'
                });
                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_date',
                    value: dateCreated
                });
                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_ship_address',
                    value: customerAddress
                });
                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_customer_vat',
                    value: jsonHeader.vatNo
                });
                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_customer_po',
                    value: jsonHeader.po
                });
                
                let deliveryTermId = [];
                if(customerId){
                    deliveryTermId = deliveryTerm(customerId) || [];
                    log.debug('Delivery Term ID Retrieved', deliveryTermId[0] + ' LENGTH: ' + deliveryTermId.length);
                }
                if (deliveryTermId && deliveryTermId.length > 0) {
                    termId = deliveryTermId[0].value; // internal ID
                    termText = deliveryTermId[0].text; // display text
                    log.debug('Delivery Term ID', termId);
                    log.debug('Delivery Term Text', termText);
                    if (termText.includes('DDP')) {
                        proformaRecords.setValue({
                            fieldId: 'custrecord_tx_proforma_inv_address',
                            value: getSubsidiaryAddress(14) // Subsidiary field ID european
                        });
                        log.debug('Invoice Address Set for DDP', invoiceAddress);
                    } else if (termText.includes('DAP')) {
                        proformaRecords.setValue({
                            fieldId: 'custrecord_tx_proforma_inv_address',
                            value: customerAddress
                        });
                        log.debug('Invoice Address Set for DAP', invoiceAddress);
                    }
                } else {
                   
                }
                try {
                    log.debug('Result Set Count', results.length);
                    let ctr = 0;
                    const records = results.map(result => {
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
                    if(jsonHeader.freight){
                        const freightAmount = jsonHeader.freight;
                        proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_description", ctr, 'Freight');
                        proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_origin", ctr, '-FRIEGHT-');
                        proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_amount", ctr, freightAmount);
                        proformaRecords.setSublistValue('recmachcustrecord_tx_proforma', "custrecord_tx_proforma_price", ctr, freightAmount);
                        //add line with description Freight
                    }
                    log.debug('Child Records Created', records);
                } catch (e) {
                    log.error('Error creating child records', e);
                    return false;
                }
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

        const getCustomerAddress = (customerId) => {
            // Lookup address from Customer
            var customerData = search.lookupFields({
                type: search.Type.CUSTOMER,
                id: customerId,
                columns: ['address']
            });
            return customerData.address;
        };

        const getSubsidiaryAddress = (subsidiaryId) => {
            // Lookup address from Subsidiary
            var subsidiaryData = search.lookupFields({
                type: search.Type.SUBSIDIARY,
                id: subsidiaryId,
                columns: ['mainaddress_text']
            });
            log.debug('Subsidiary Address', subsidiaryData.mainaddress_text);
            return subsidiaryData.mainaddress_text;
        };

        const deliveryTerm = (customerId) => {
            const deliveryTerm = [];
            const customerData = search.lookupFields({
                type: search.Type.CUSTOMER,
                id: customerId,
                columns: ['custentity_sta_uf_deliveryterm']
            });
            
            deliveryTerm = customerData.custentity_sta_uf_deliveryterm;
            log.debug('Delivery Term ID', deliveryTerm);
            return deliveryTerm;
        };

        const onRequest = (context) => {
            if (context.request.method === 'GET') {
                return getMethod(context);
            } else if (context.request.method === 'POST') {
                const customerId = context.request.parameters.custpage_customer;
                const proformaHeader = context.request.parameters;
                const jsonHeader = {
                    freight: proformaHeader.custpage_freight || '',
                    vatNo: proformaHeader.custpage_vat_no || '',
                    po: proformaHeader.custpage_po || '',
                    invoiceAddress: proformaHeader.custpage_invoice_address || '',
                    billAddress: proformaHeader.custpage_bill_address || ''
                }
                log.debug('Customer ID in POST', customerId);
                const selectedFulfillments = postMethod(context);
                const proformaRecords = createProformaRecords(customerId, selectedFulfillments, jsonHeader);
                log.debug('Proforma Records Created', proformaRecords);
            }
        };

        return {
            onRequest: onRequest
        }



    });