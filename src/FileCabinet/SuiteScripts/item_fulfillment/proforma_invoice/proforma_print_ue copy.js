/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/redirect', 'N/log', './ProformaUIService',
    './ProformaRecordService', 'N/runtime', './ProformaSearchService',
    'N/search', 'N/record', 'N/render'
], (redirect, log, uiService, recordService, runtime, proformaSearchService, search, record, render) => {

    const beforeLoad = (ctx) => {
        if (ctx.type === ctx.UserEventType.CREATE) {
            uiService.render({
                form: ctx.form,
                record: ctx.newRecord,
                requestParams: ctx.request.parameters
            });
            ctx.newRecord.setValue({
                fieldId: 'customform',
                value: 218 // Proforma Invoice Form
            });
            return;
        } if (ctx.type === ctx.UserEventType.PRINT) {
            const jsonProformaInfo = recordService.getTotals({ id: ctx.newRecord.id, type: ctx.newRecord.type });
            uiService.addFieldforPDF({ form: ctx.form, jsonProformaInfo});
        }
    };
    const beforeSubmit = (ctx) => {

    };
    /**
     * 50 preforma lines can be created per execution
     * @timeprocessing winthin a second
     * @governanceusage 225 for 27 line added
     */
    const afterSubmit = (ctx) => {
        if (ctx.type === ctx.UserEventType.CREATE) {
            log.debug('START - Remaining Governance',
                runtime.getCurrentScript().getRemainingUsage()
            );
            let itemFulfillmentIds = recordService.getSelectedFulfillments({
                currentRecord: ctx.newRecord
            });
            if (itemFulfillmentIds && itemFulfillmentIds.length > 0) {
                const lineCountAdded = recordService.addProformaLinesFromFulfillments({
                    parentId: ctx.newRecord.id,
                    itemFulfillmentIds: itemFulfillmentIds
                });
                if (lineCountAdded && lineCountAdded > 0) {
                    redirect.toRecord({
                        type: ctx.newRecord.type,
                        id: ctx.newRecord.id,
                        isEditMode: false
                    });
                } else {
                    log.debug('No lines were added to the Proforma Record');
                }
                log.debug('END - Remaining Governance',
                    runtime.getCurrentScript().getRemainingUsage()
                );
            }
        }
    };

    /**
     * @timeprocessing winthin a second
     * @governanceusage 121 for 27 line added
     * 
     */
    /* const afterSubmit = (ctx) => {
        log.debug('START - After Submit', 
            runtime.getCurrentScript().getRemainingUsage()
        );
        let proformaId = null;
        if (ctx.type !== ctx.UserEventType.CREATE) return;
        // get all the selected item fulfillments
        let itemFulfillmentIds = recordService.getSelectedFulfillments({
            currentRecord: ctx.newRecord
        });
        // create proforma lines from the selected item fulfillments
        let updatedRecord = {};
        if (itemFulfillmentIds && itemFulfillmentIds.length > 0) {
            updatedRecord = createProformaRecords({
                ctx: ctx,
                itemFulfillmentIds: itemFulfillmentIds
            });
        }
        //update the proforma record added the lines
        if (updatedRecord) {
            updatedRecord.setValue({
                fieldId: 'customform',
                value: 218
            });
            proformaId = updatedRecord.save();
            redirect.toRecord({
                type: ctx.newRecord.type,
                id: ctx.newRecord.id,
                isEditMode: false
            });
        }
        log.debug('END - After Submit', 
            runtime.getCurrentScript().getRemainingUsage()
        );
    };

   const createProformaRecords = ({ ctx, itemFulfillmentIds }) => {
        const proformaRecords = record.load({
            type: ctx.newRecord.type,
            id: ctx.newRecord.id,
            isDynamic: false
        }) ;
        let results = proformaSearchService.searchLineItemsFulfillments(itemFulfillmentIds);
        log.debug('Line Items Count', results.length);
        if (!results || results.length === 0) {
            log.debug('No results found for the given criteria.');
            return false;
        }
        try {
            results.map((result, ctr) => {
                const itemDescription = result.getValue({ name: 'custitem_tx_pim_tarif_descr', join: 'item', summary: search.Summary.GROUP });
                const countryOfOrigin = result.getValue({ name: 'custitem_tx_pim_countryoforigin', join: 'item', summary: search.Summary.GROUP });
                const tariffPIM = result.getValue({ name: 'custitem_tx_tariff_pim', join: 'item', summary: search.Summary.GROUP });
                const totalFxAmount = result.getValue({ name: 'fxamount', summary: search.Summary.SUM });
                const totalQuantity = result.getValue({ name: 'quantity', summary: search.Summary.SUM });
                const totalWeight = result.getValue({ name: 'custcol_tx_line_weight', summary: search.Summary.SUM });
                const totalPurPriceEUR = result.getValue({ name: 'custcol_tx_orderline_purpriceeur', summary: search.Summary.SUM });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_tariff_no",
                    line: ctr,
                    value: tariffPIM
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_description",
                    line: ctr,
                    value: itemDescription
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_origin",
                    line: ctr,
                    value: countryOfOrigin
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_net_quantity",
                    line: ctr,
                    value: totalQuantity
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_amount",
                    line: ctr,
                    value: totalFxAmount
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_weight",
                    line: ctr,
                    value: totalWeight
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_price",
                    line: ctr,
                    value: totalPurPriceEUR
                });
                proformaRecords.setSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: "custrecord_tx_proforma_line_fulfillment",
                    line: ctr,
                    value: result.getValue({ name: 'internalid', summary: search.Summary.GROUP })
                });
            });
            return proformaRecords;
        } catch (e) {
            log.error('Error creating child records', e);
            return false;
        }
    }; */
    return { beforeLoad, afterSubmit, beforeSubmit };
}); 
