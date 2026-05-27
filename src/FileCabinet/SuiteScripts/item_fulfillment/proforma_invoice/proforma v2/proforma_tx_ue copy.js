/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/record', './proforma_tx_record_helper.js', './proforma_tx_search_helper'],
    (record, recordService, searchService) => {

        const createProforma = ({ context }) => {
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
            const packInformation = searchService.getPackageData(fulfillmentRecord.id);
            if (packInformation.length > 0) {
                const pack = packInformation[0];

                proformaRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_package_qty',
                    value: parseInt(pack.parcelCount, 10) || 0,

                });

                proformaRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_package_weight',
                    value: parseFloat(pack.grossWeight) || 0.00,
                });
            } else { throw new Error('No package information found for this fulfillment') }
            const ifId = fulfillmentRecord.id;
            proformaRecord.setValue({
                fieldId: 'custrecord_tx_proforma_itemfulfillment',
                value: ifId,
            });
            const proformaId = proformaRecord.save();
            const shipCountry = fulfillmentRecord.getValue({ fieldId: 'shipcountry' });
            const category = getProformaCategory(shipCountry);
            log.debug('Determined Proforma Category', {
                shipCountry: shipCountry,
                category: category
            });
            record.submitFields({
                type: fulfillmentRecord.type,
                id: fulfillmentRecord.id,
                values: {
                    custbody_tx_customs_text: category,
                    custbody_proforma_tx: proformaId
                }
            });
            log.debug('Saved ID', proformaId);
            return proformaId;
        };

        //Add button to print the proforma invoice in the item fulfillment record
        const addButtonPRintProforma = ({ context }) => {
            const fulfillmentRecord = context.newRecord;
            const proformaId = fulfillmentRecord.getValue({
                fieldId: 'custbody_proforma_tx'
            })
            const url = "'/app/accounting/print/hotprint.nl?regular=T&sethotprinter=T&formnumber=219&id=" + proformaId + "&label=Proforma&printtype=CUSTOMRECORD&trantype=CUSTOM&recordtype=customrecord_tx_proforma'"
            const form = context.form;
            form.addButton({
                id: 'custpage_printproforma',
                label: 'Print Proforma',
                functionName: `window.open(${url}, '_blank' )`
            });
        };

        const getProformaCategory = (countryCode) => {

            if (!countryCode) return 4;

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

            //HKE (Hong Kong)
            if (countryCode === 'HK') {
                return 1;
            }

            //Default
            return 4;
        };

        const beforeLoad = (context) => {
            addButtonPRintProforma({ context });
            //setProformaCategory({ context });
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


        const beforeSubmit = (context) => {
            log.debug('BeforeSubmit triggered', {
                type: context.type,
                id: context.newRecord.id
            });
            /* if (
                context.type !== context.UserEventType.EDIT &&
                context.type !== context.UserEventType.XEDIT
            ) return;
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
            }); */
        };
        return {
            beforeSubmit,
        };
    });