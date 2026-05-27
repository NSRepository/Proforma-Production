/**
 * 
 * 
 * @NApiVersion 2.1
 * @NModuleScope Public
 * @description - handles record operations for Proforma Invoices
 * @typedef {function} ProformaPdfContext
 */

define(['N/record', 'N/log', 'N/search', 'N/redirect', './ProformaSearchService'
], (record, log, search, _redirect, proformaSearchService) => {
    /**
     * Get the selected item fulfillments from the current record.
     * @param {*} param - The current record context.
     * @returns {Array} - An array of selected item fulfillment IDs.
     * 
     */
    const getSelectedFulfillments = ({ currentRecord }) => {
        const count = currentRecord.getLineCount({
            sublistId: 'custpage_fulfillment_list'
        });
        let selectedFulfillments = [];
        for (let i = 0; i < count; i++) {
            const selected = currentRecord.getSublistValue({
                sublistId: 'custpage_fulfillment_list',
                fieldId: 'custpage_select',
                line: i
            });

            if (selected === 'T') {
                const fulfillmentId = currentRecord.getSublistValue({
                    sublistId: 'custpage_fulfillment_list',
                    fieldId: 'internalid',
                    line: i
                });
                selectedFulfillments.push(fulfillmentId);
            }
        }
        log.debug({
            title: 'RecordService - getSelectedFulfillments()',
            details: 'SELECTED FULFILLMENTS: ' + selectedFulfillments
        });
        return selectedFulfillments;
    };
    /**
     * @description Adds Proforma lines from selected item fulfillments to the parent Proforma record.
     * @param {*} param - The parent Proforma record ID and item fulfillment IDs.
     * @returns {number|boolean} - The number of lines added or false on failure.
     * @version 1.0
     * @totalcost 225 governance for 27 lines added
     */
    const addProformaLinesFromFulfillments = ({ parentId, itemFulfillmentIds, baseOrPurchasePrice }) => {
        if (!itemFulfillmentIds || itemFulfillmentIds.length === 0) {
            log.audit({
                title: 'No item fulfillment IDs provided',
                details: {
                    file: 'ProformaRecordService.js',
                    function: 'addProformaLinesFromFulfillments',
                    paramas: { parentId, itemFulfillmentIds, baseOrPurchasePrice }
                }
            });
            return false;
        }
        if (!parentId) {
            log.audit({
                title: 'No parent ID provided',
                details: {
                    file: 'ProformaRecordService.js',
                    function: 'addProformaLinesFromFulfillments',
                    paramas: { parentId, itemFulfillmentIds }
                }
            });
            return false;
        }
        log.debug({title: 'Adding Proforma Lines from Fulfillments',
             details: { 
                file: 'ProformaRecordService.js',
                function: 'addProformaLinesFromFulfillments',
                paramas: { parentId, itemFulfillmentIds }
             }
        });
        /**
         * start creating proforma lines
         */
        try {
            const proformaChild = record.create({
                type: 'customrecord_tx_proforma_line',
                isDynamic: true
            });
            let results = proformaSearchService.searchLineItemsFulfillments(itemFulfillmentIds);
            if (!results || results.length === 0) {
                log.audit('No line items found for the selected fulfillments');
                return false;
            }
            
            let lineCounter = 0;
            results.map((result) => {
                let totalPurPriceEUR = 0;
                log.debug({ title: 'baseOrPurchasePrice value', details: baseOrPurchasePrice });
                if(baseOrPurchasePrice == true) {
                    totalPurPriceEUR = result.getValue({ name: 'custcol_tx_orderline_purpriceeur', summary: search.Summary.SUM });
                } else {
                    const formulaCol = result.columns.find(col =>
                        col.name === 'formulacurrency' &&
                        col.summary === search.Summary.SUM &&
                        col.label === 'Amount (Discount inc.)'
                    );
                    totalPurPriceEUR = result.getValue(formulaCol);
                }
                const itemDescription = result.getValue({ name: 'custitem_tx_pim_tarif_descr', join: 'item', summary: search.Summary.GROUP });
                const countryOfOrigin = result.getValue({ name: 'custitem_tx_pim_countryoforigin', join: 'item', summary: search.Summary.GROUP });
                const tariffPIM = result.getValue({ name: 'custitem_tx_tariff_pim', join: 'item', summary: search.Summary.GROUP });
                const totalFxAmount = result.getValue({ name: 'fxamount', summary: search.Summary.SUM });
                const totalQuantity = result.getValue({ name: 'quantity', summary: search.Summary.SUM });
                const totalWeight = result.getValue({ name: 'custcol_tx_line_weight', summary: search.Summary.SUM });
                //const totalPurPriceEUR = result.getValue({ name: 'custcol_tx_orderline_purpriceeur', summary: search.Summary.SUM });
                const totalAmount = parseFloat(totalPurPriceEUR * totalQuantity).toFixed(2); //TODO: verify what should be the corerct calculation
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma',
                    value: parentId
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_tariff_no',
                    value: tariffPIM
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_description',
                    value: itemDescription
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_origin',
                    value: countryOfOrigin
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_net_quantity',
                    value: totalQuantity
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_amount',
                    value: totalFxAmount
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_weight',
                    value: totalWeight
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_price',
                    value: totalPurPriceEUR
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_amount',
                    value: totalAmount
                });
                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_line_fulfillment',
                    value: result.getValue({ name: 'internalid', summary: search.Summary.GROUP })
                });
                proformaChild.save();
                lineCounter += 1;
            });
            log.debug({ title: 'Number of Proforma Child Records Created', details: { count: lineCounter } });
            return lineCounter;
        } catch (e) {
            log.debug({
                title: 'Error creating Proforma Child Records',
                details: {
                    name: e.name,
                    error: e.message,
                    stack: e.stack
                }
            });
            return false;
        }
    };
    /**
     * @description Calculates totals, line details, and origin calculations for a Proforma record.
     * @param {*} - The Proforma record ID and type.
     * @typedef {function} proformaPdfContext
     * @returns {Object} - An object containing total amount, total quantity, total weight, proforma lines, and promo data by origin.
     * @version 1.0
     * @totalcost 50 governance
     */
    const proformaPdfContext = ({ id, type }) => {
        if (!id || !type) {
            log.audit('No ID or type provided for Proforma record');
            return;
        }
        log.debug({title: 'Calculating Totals, Line Details for pdf, and Origin Calculations',
             details: { 
                file: 'ProformaRecordService.js',
                function: 'getTotals',
                params: { id, type }
             }
        });
        let proformaRec = record.load({ type, id });
        const lineCount = proformaRec.getLineCount({ sublistId: 'recmachcustrecord_tx_proforma' });
        let totalAmount = 0;
        let totalQty = 0;
        let totalWeight = 0.00;
        let proformaLines = [];
        let totalPrice = 0;
         for (let i = 0; i < lineCount; i++) {
            let price = parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_price',
                line: i
            })) || 0;
            let quantity = parseInt(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_net_quantity',
                line: i
            })) || 0;
            let weight = parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_weight',
                line: i
            })) || 0;

            totalPrice = price * quantity;

            const itemDescription = proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_description',
                line: i
            }) || '';
            const itemOrigin = proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_origin',
                line: i
            }) || '';
            const itemTariffNo = proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_tariff_no',
                line: i
            }) || '';
            const itemWeight = proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_weight',
                line: i
            }) || 0.00;
            if(itemDescription == 'FREIGHT' && itemOrigin == '' && itemTariffNo == ''){
                proformaLines.push({description: itemDescription,totalPrice: totalPrice});
            }else{
                proformaLines.push({
                    description: itemDescription,
                    origin: itemOrigin,
                    tariffno: itemTariffNo,
                    price: price,
                    quantity: quantity,
                    weight: itemWeight,
                    totalPrice: totalPrice
                });
            }
            totalQty += quantity || 0;
            totalWeight += weight || 0;
            totalAmount +=  totalPrice || 0;
        }
        // Group by origin then total and add to form
        const grouped = proformaLines.reduce((acc, line) => {
            const key = line.origin;
            if (!acc[key]) {
                acc[key] = { origin: key, total: 0 };
            }
            acc[key].total += line.totalPrice || 0;
            return acc;
        }, {});
        let promoDataOrigin = Object.values(grouped);
        return {
            totalAmount: totalAmount.toFixed(2),
            totalQty: totalQty.toFixed(2),
            totalWeight: totalWeight.toFixed(2),
            proformaLines: proformaLines,
            promoDataOrigin: promoDataOrigin,
        };
    };
    return ({
        getSelectedFulfillments, 
        addProformaLinesFromFulfillments, 
        proformaPdfContext
    });
});
