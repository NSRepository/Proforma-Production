/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/url', 'N/log'], function( url, log) {

    const beforeLoad = (context) => {
        try {
            log.debug('Context Type', context.type);
            if (context.type !== context.UserEventType.VIEW && context.type !== context.UserEventType.EDIT) {
                return;
            }
            const form = context.form;
            const itemFulfillmentId = context.newRecord.id;
            const soId = context.newRecord.getValue({ fieldId: 'createdfrom' });
            const proformaId = context.newRecord.getValue({ fieldId: 'custbody_tx_proforma' });

            let suiteletUrl = '';
            if (proformaId) {
                log.debug('Proforma already exists', proformaId);
                suiteletUrl = url.resolveRecord({
                    recordType: 'customrecord_tx_proforma',
                    recordId: proformaId,
                    isEditMode: true
                });
            }else {
                suiteletUrl = url.resolveScript({
                    scriptId: 'customscript_proforma_invoice_sl',
                    deploymentId: 'customdeploy_proforma_invoice_sl',
                    params: {
                        itemFulfillmentId: itemFulfillmentId,
                        salesOrderId: soId
                    }
                });
            }
            form.addButton({
                id: 'custpage_btn_proforma_invoice',
                label: 'Proforma Invoice',
                functionName: 'window.open("' + suiteletUrl + '","_self")'
            });

        } catch (e) {
            log.error('Error in beforeLoad', e.message);
        }
    }
    return {
        beforeLoad: beforeLoad
    };
});
