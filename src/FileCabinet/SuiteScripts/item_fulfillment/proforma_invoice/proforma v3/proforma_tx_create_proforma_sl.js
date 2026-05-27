/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/record', './proforma_tx_record_helper.js', './proforma_tx_search_helper.js','N/log', 'N/redirect'],
(record, recordService, searchService, log, redirect) => {

    const onRequest = (context) => {
        try {
            const { request } = context;
            log.debug('Suitelet Request Received', {
                method: request.method,
                parameters: request.parameters
            });
            const recIFId = request.parameters.ifId;
            log.debug('Suitelet Request Received', { ifId: recIFId });
            if (!recIFId) {
                throw new Error('Missing Item Fulfillment ID');
            }

            // Create Proforma
            const proformaRecord = record.create({
                type: 'customrecord_tx_proforma',
                isDynamic: true
            });

            // 🔹 Get package info (same as your UE logic)
            const packInformation = searchService.getPackageData(recIFId);

            if (packInformation?.length > 0) {
                const pack = packInformation[0];

                proformaRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_package_qty',
                    value: parseInt(pack.parcelCount, 10) || 0
                });

                proformaRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_package_weight',
                    value: parseFloat(pack.grossWeight) || 0
                });
            }

            // 🔹 Link Item Fulfillment
            proformaRecord.setValue({
                fieldId: 'custrecord_tx_proforma_itemfulfillment',
                value: ifId
            });

            const proformaId = proformaRecord.save();

            // 🔹 Update IF record
            record.submitFields({
                type: record.Type.ITEM_FULFILLMENT,
                id: ifId,
                values: {
                    custbody_proforma_tx: proformaId
                }
            });

            // 🔹 Add lines (your helper)
            recordService.addProformaLinesFromFulfillments({
                parentId: proformaId,
                itemFulfillmentIds: ifId
            });
            redirect.toRecord({
                type: record.Type.ITEM_FULFILLMENT,
                id: ifId
            });
        } catch (e) {
            log.error('Suitelet Error', e);

            context.response.write({
                output: JSON.stringify({
                    success: false,
                    message: e.message
                })
            });
        }
    };

    return { onRequest };
});