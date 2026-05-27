/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/record', 'N/search', 'N/url', 'N/ui/serverWidget', 'N/log', 'N/redirect'],
    function (record, search, url, serverWidget, log, redirect) {

        const onRequest = (context) => {
            const request = context.request;
            const response = context.response;
            log.debug('Request Method', request.method);
            try {
                // Get parameters from the URL (passed from the UE button)
                const itemFulfillmentId = request.parameters.itemFulfillmentId;
                const salesOrderId = request.parameters.salesOrderId; // optional

                if (!itemFulfillmentId) {
                    response.write('Missing parameter: itemFulfillmentId');
                    return;
                }

                // Load the saved search
                const mySearch = search.load({ id: 'customsearch2416' }); // your saved search

                // Add filter for Item Fulfillment internal ID
                mySearch.filters.push(search.createFilter({
                    name: 'internalid',           // Field to filter
                    type: search.Type.SALES_ORDER, // Specify the record type
                    operator: search.Operator.ANYOF,
                    values: [Number(salesOrderId)]
                }));


                // Run the search
                const results = mySearch.run().getRange({ start: 0, end: 50 });
                log.debug('Search Results', results);
                if (!results || results.length === 0) {
                    response.write('No records found');
                    return;
                }
                log.debug('Number of Results', results.length);
                const proformaRecords = record.create({
                    type: 'customrecord_tx_proforma'
                });

                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_salesorder',
                    value: salesOrderId
                });
                proformaRecords.setValue({
                    fieldId: 'custrecord_tx_proforma_itemfulfillment',
                    value: itemFulfillmentId
                });
                try {
                    let ctr = 0;
                    const records = results.map(result => {
                        log.debug('Processing Line Number', ctr);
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
                        ctr++;
                    });
                } catch (e) {
                    log.error('Error creating child records', e);
                    return false;
                }
                const proformaId = proformaRecords.save();
                log.debug('Proforma PARENT Record Created', proformaId);
                record.submitFields({
                    type: 'itemfulfillment',
                    id: itemFulfillmentId,
                    values: {
                        custbody_tx_proforma: proformaId
                    }
                });
                redirect.toRecord({
                    type: 'customrecord_tx_proforma',
                    id: proformaId,
                    isEditMode: true // set to true if you want to open in edit mode
                });
            } catch (e) {
                response.write('Error: ' + e);
            }
        };

        return {
            onRequest: onRequest
        };
    });
