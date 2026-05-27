/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/currentRecord', 'N/url'], (currentRecord, url) => {

const fieldChanged = (context) => {
    if (context.fieldId === 'custpage_customer') {
        const rec = currentRecord.get();
        const customerId = rec.getValue('custpage_customer');

        const suiteletUrl = url.resolveScript({
            scriptId: 'customscript_proforma_custom_sl',
            deploymentId: 'customdeploy_proforma_custom_sl',
            params: {
                customer: customerId
            }
        });
        window.location.href = suiteletUrl;
    }
}
    return {
        fieldChanged: fieldChanged
    };
}); 
