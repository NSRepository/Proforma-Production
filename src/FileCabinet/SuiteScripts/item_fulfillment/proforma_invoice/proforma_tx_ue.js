/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/record', './ProformaRecordService'], (record,recordService) => {

    const createProforma = ({context}) => {
        const fulfillmentRecord = context.newRecord;
        log.debug('AfterSubmit EDIT triggered', {
            id: fulfillmentRecord.id,
            type: fulfillmentRecord.type,
        });
        const proformaRecord = record.create({
            type: 'customrecord_tx_proforma',
            isDynamic: true,
        });
        //Item fulfillment Information
        const ifId = fulfillmentRecord.id;
        proformaRecord.setValue({
            fieldId: 'custrecord_tx_proforma_itemfulfillment',
            value: ifId,
        });
        const proformaId = proformaRecord.save();
        log.debug('Saved ID', proformaId);
        return proformaId;
    };

    const afterSubmit = (context) => {
        const fulfillmentRecord = context.newRecord;
        if (context.type !== context.UserEventType.EDIT) return;
        try {
            const ProformaId = createProforma({
                context: context
            });
            const lineCountAdded = recordService.addProformaLinesFromFulfillments({
                parentId: ProformaId,
                itemFulfillmentIds: fulfillmentRecord.id,
            });
        } catch (e) {
            log.error('afterSubmit ERROR', {
              message: e.message,
              stack: e.stack
            });
        }
    };
    return {
        afterSubmit
    };
});