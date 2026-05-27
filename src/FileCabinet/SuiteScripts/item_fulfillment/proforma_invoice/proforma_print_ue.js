/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 * handles user event operations for Proforma Invoices
 */
define(['N/redirect', 'N/log', './ProformaUIService',
    './ProformaRecordService', 'N/runtime'
], (redirect, log, uiService, recordService, runtime) => {
    const beforeLoad = (ctx) => {

        if (ctx.type === ctx.UserEventType.CREATE) {
            // Render the Proforma Invoice UI
            if (!ctx.request) {
                return;
            }
            uiService.render({
                form: ctx.form,
                record: ctx.newRecord,
                requestParams: ctx.request.parameters
            });
            return;
        } if (ctx.type === ctx.UserEventType.PRINT) {
            // Add fields for the PDF form
            const jsonProformaContext = recordService.proformaPdfContext({ id: ctx.newRecord.id, type: ctx.newRecord.type });
            uiService.addFieldforPDF({ form: ctx.form, jsonProformaContext });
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
            log.debug({
                title: 'START - Remaining Governance',
                details: runtime.getCurrentScript().getRemainingUsage()
            });
            const newRecordId = ctx.newRecord.id;
            const baseOrPurchasePrice = ctx.newRecord.getValue({ fieldId: 'custrecord_tx_proforma_purchase_price' });
            let itemFulfillmentIds = recordService.getSelectedFulfillments({
                currentRecord: ctx.newRecord
            });
            log.debug({
                title: 'Parameters for addProformaLinesFromFulfillments',
                details: { parentId: newRecordId, itemFulfillmentIds, baseOrPurchasePrice }
            });
            if (itemFulfillmentIds && itemFulfillmentIds.length > 0) {
                const lineCountAdded = recordService.addProformaLinesFromFulfillments({
                    parentId: ctx.newRecord.id,
                    itemFulfillmentIds: itemFulfillmentIds,
                    baseOrPurchasePrice: baseOrPurchasePrice
                });
                if (lineCountAdded && lineCountAdded > 0) {
                    redirect.toRecord({
                        type: ctx.newRecord.type,
                        id: ctx.newRecord.id,
                        isEditMode: false
                    });
                } else {
                    log.debug({
                        title: 'No lines were added to the Proforma Record',
                        details: {
                            file: 'proforma_print_ue.js',
                            function: 'afterSubmit',
                            params: { parentId: ctx.newRecord.id, itemFulfillmentIds }
                        }
                    });
                }
                log.debug({
                    title: 'END - Remaining Governance',
                    details: runtime.getCurrentScript().getRemainingUsage()
                });
            }
        }
    };
    return { beforeLoad, afterSubmit, beforeSubmit };
}); 
