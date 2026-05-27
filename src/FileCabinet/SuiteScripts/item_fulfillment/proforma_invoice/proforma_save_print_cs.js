/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * handles client script operations for Proforma Invoices
 */
define(['N/url', 'N/log', 'N/currentRecord'], (url, log, currentRecord) => {
    /**
     * Handles the fieldChanged for the Proforma Invoice UI Filters
     * @param {*} context 
     */

    const pageInit = (context) => {
        const today = new Date();
        const formattedDate = (today.getMonth() + 1).toString().padStart(2, '0') + '/' +
            today.getDate().toString().padStart(2, '0') + '/' +
            today.getFullYear();
        var currentUrl = url.resolveRecord({
            isEditMode: true,
            recordType: 'customrecord_tx_proforma',
            params: {
                custrecord_tx_proforma_if_from_date: formattedDate,
                custrecord_tx_proforma_if_to_date: formattedDate,
                cf: "219",
                wf: "T",
                r: "T",
                //id : scriptContext.currentRecord.id,
                machine: 'custpage_fulfillment_list',
                ts: new Date().getTime()
            }
        });
        document.getElementById('server_commands').src = currentUrl
        //searchFilterChanged(context);
    };
    const fieldChanged = (context) => {
        searchFilterChanged(context);
    }

    const searchFilterChanged = (context) => {
        const rec = currentRecord.get();
        if (context.fieldId === 'custrecord_tx_proforma_ship_country' ||
            context.fieldId === 'custrecord_tx_proforma_customer' ||
            context.fieldId === 'custrecord_tx_proforma_if_from_date' ||
            context.fieldId === 'custrecord_tx_proforma_if_to_date' ||
            context.fieldId === 'custrecord_tx_proforma_if_currency' ||
            context.fieldId === 'custrecord_tx_proforma_subsidiary' ||
            context.fieldId === 'custrecord_tx_delivery_term' ||
            context.fieldId === 'custrecord_tx_proforma_teamshop') {

            var currentUrl = url.resolveRecord({
                isEditMode: true,
                recordType: 'customrecord_tx_proforma',
                params: {
                    custrecord_tx_proforma_customer: rec.getValue({ fieldId: 'custrecord_tx_proforma_customer' }),
                    custrecord_tx_proforma_ship_country: rec.getText({ fieldId: 'custrecord_tx_proforma_ship_country' }),
                    custrecord_tx_proforma_if_from_date: rec.getValue({ fieldId: 'custrecord_tx_proforma_if_from_date' }),
                    custrecord_tx_proforma_if_to_date: rec.getValue({ fieldId: 'custrecord_tx_proforma_if_to_date' }),
                    custrecord_tx_proforma_if_currency: rec.getValue({ fieldId: 'custrecord_tx_proforma_if_currency' }),
                    custrecord_tx_proforma_subsidiary: rec.getValue({ fieldId: 'custrecord_tx_proforma_subsidiary' }),
                    custrecord_tx_delivery_term: rec.getValue({ fieldId: 'custrecord_tx_delivery_term' }),
                    custrecord_tx_proforma_teamshop: rec.getValue({ fieldId: 'custrecord_tx_proforma_teamshop' }),
                    cf: "219",
                    wf: "T",
                    r: "T",
                    //id : scriptContext.currentRecord.id,
                    machine: 'custpage_fulfillment_list',
                    ts: new Date().getTime()
                }
            });
            document.getElementById('server_commands').src = currentUrl
        }
    };
    const createProforma = () => {
        var rec = currentRecord.get();

        var suiteletUrl = url.resolveScript({
            scriptId: 'customscript_proforma_tx_create_button',
            deploymentId: 'customdeploy_proforma_tx_create_button',
            params: {
                ifId: rec.id
            }
        });

        https.get({ url: suiteletUrl });

        alert('Proforma generation triggered');
    }

    return { fieldChanged, searchFilterChanged, pageInit, createProforma };

});
