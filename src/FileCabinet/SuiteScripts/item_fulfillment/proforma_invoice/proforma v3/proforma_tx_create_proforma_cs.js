/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 */
define(['N/currentRecord', 'N/url', 'N/https'], (currentRecord, url, https) => {

    const pageInit = () => {

    };

    const createProforma = () => {
        const rec = currentRecord.get();
        //alert('Current Record ID: ' + rec.id);
        const suiteletUrl = url.resolveScript({
            scriptId: 'customscript_proforma_tx_create_button',
            deploymentId: 'customdeploy_proforma_tx_create_button',
            params: {
                ifId: rec.id
            }
        });

        window.location.href = suiteletUrl;
    };

    const printProforma = (proformaId) => {
        const id = proformaId.id;
        if (!proformaId) {
            alert('No Proforma linked.');
            return;
        }

        const url = `/app/accounting/print/hotprint.nl?regular=T&sethotprinter=T&formnumber=219&id=${id}&label=Proforma&printtype=CUSTOMRECORD&trantype=CUSTOM&recordtype=customrecord_tx_proforma`;

        window.open(url, '_blank');
    };


    return {
        createProforma: createProforma,
        pageInit: pageInit,
        printProforma: printProforma
    };
});