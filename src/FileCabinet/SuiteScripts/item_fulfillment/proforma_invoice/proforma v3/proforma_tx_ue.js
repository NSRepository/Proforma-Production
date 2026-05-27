/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define([ './proforma_tx_record_helper.js'],
    (recordService) => {

        //Add button to print the proforma invoice in the item fulfillment record
        const addButtonPRintProforma = ({ context }) => {
            const fulfillmentRecord = context.newRecord;
            const proformaId = fulfillmentRecord.getValue({
                fieldId: 'custbody_proforma_tx'
            })
            
            const url = "'/app/accounting/print/hotprint.nl?regular=T&sethotprinter=T&formnumber=219&id=" + proformaId + "&label=Proforma&printtype=CUSTOMRECORD&trantype=CUSTOM&recordtype=customrecord_tx_proforma'"
            const form = context.form;
            if (proformaId) {
                form.addButton({
                    id: 'custpage_printproforma',
                    label: 'Print Proforma',
                    functionName: `printProforma({id: ${proformaId}})`
                });
            }
        };

        const addButtonGenerateProforma = ({ context }) => {
            const fulfillmentRecord = context.newRecord;
            const proformaId = fulfillmentRecord.getValue({
                fieldId: 'custbody_proforma_tx'
            });
            
            
            const form = context.form;

            
            if (!proformaId) {
                form.addButton({
                    id: 'custpage_generateproforma',
                    label: 'Generate Proforma',
                    functionName: 'createProforma()'
                });
            }
        };
        const getProformaCategory = (countryCode) => {
            countryCode = countryCode.toUpperCase();

            // Japan 
            if (countryCode === 'JP') {
                return 3;
            }

            // REX countries
            const rexCountries = new Set([
                'CA', 'GB', 'NZ', 'VN', 'SG',
                'GH', 'CI', 'MU', 'SC', 'ZW', 'MG'
            ]);

            if (rexCountries.has(countryCode)) {
                return 2;
            }
            //Default
            return 1;
        };

        const beforeLoad = (context) => {
            log.debug('beforeLoad Triggered', {
                type: context.type,
                id: context.newRecord.id
            });
            const form = context.form;
            if (context.type !== context.UserEventType.VIEW) return;
            form.clientScriptModulePath = 'SuiteScripts/item_fulfillment/proforma_invoice/proforma v3/proforma_tx_create_proforma_cs.js';
            addButtonPRintProforma({ context });
            addButtonGenerateProforma({ context });
            //setProformaCategory({ context });
        };

        const beforeSubmit = (context) => {
            if (context.type !== context.UserEventType.EDIT) return;
            const rec = context.newRecord;

            const shipCountry = rec.getValue({ fieldId: 'shipcountry' });

            const category = getProformaCategory(shipCountry);
            log.debug('Determined Proforma Category', {
                shipCountry,
                category
            });
            rec.setValue({
                fieldId: 'custbody_tx_customs_text',
                value: category
            });
        };
        const afterSubmit = (context) => {
            const fulfillmentRecord = context.newRecord;
            if (context.type !== context.UserEventType.EDIT) return;
            try {
                const ProformaId = recordService.createProforma({
                    context: context
                });
                const lineCountAdded = recordService.addProformaLinesFromFulfillments({
                    parentId: ProformaId,
                    itemFulfillmentIds: fulfillmentRecord.id,
                });
                log.debug('Proforma Creation Success', {
                    ProformaId,
                    lineCountAdded
                });
            } catch (e) {
                log.error('afterSubmit ERROR', {
                    message: e.message,
                    stack: e.stack
                });
            }
        };
        return {
            beforeLoad,
            beforeSubmit,
           afterSubmit
        };
    });