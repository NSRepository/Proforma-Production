/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/url', 'N/log', 'N/record', 'N/render', 'N/search', 'N/ui/serverWidget'], (url, log, record, render, search, ui) => {

    // Function to get subsidiary fields
    const getSubsidiaryField = (customerId) => {
        try {
            const customerData = search.lookupFields({
                type: record.Type.CUSTOMER,
                id: customerId,
                columns: ['subsidiary']
            });
            const subsidiary = customerData.subsidiary && customerData.subsidiary.length
                ? customerData.subsidiary[0].value
                : null;
            log.debug('Subsidiary ID', subsidiary);
            if (subsidiary) {
                const subsidiaryRec = record.load({
                    type: record.Type.SUBSIDIARY,
                    id: subsidiary
                });
                return {
                    mainaddress_text: subsidiaryRec.getValue({ fieldId: 'mainaddress_text' }),
                    busin: subsidiaryRec.getValue({ fieldId: 'custrecord_sta_einvoicing_payee_busin_id' }),
                    vat: subsidiaryRec.getValue({ fieldId: 'custrecord_sta_einvoicing_payee_vat' }),
                    phone: subsidiaryRec.getValue({ fieldId: 'custrecord_invoice_company_phone' }),
                    email: subsidiaryRec.getValue({ fieldId: 'custrecord_invoice_company_email' })
                }
            }
        } catch (error) {
            log.error('Error adding subsidiary', error);
        }
    };

    // Create lines and calculate totals
    const createLines = (proformaRec, proformaLineCount) => {
        log.debug('Proforma Line Count', proformaLineCount);
        const proformaLines = [];
        let totalQty = 0.00;
        let totalValue = 0.00;
        let totalWeight = 0.00;
        for (let i = 0; i < proformaLineCount; i++) {
            const price = parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_price',
                line: i
            })) || 0.00;
            const quantity = parseInt(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_net_quantity',
                line: i
            })) || 0;

            proformaLines.push({
                description: proformaRec.getSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: 'custrecord_tx_proforma_description',
                    line: i
                }),
                origin: proformaRec.getSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: 'custrecord_tx_proforma_origin',
                    line: i
                }),
                tarif_code: proformaRec.getSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: 'custrecord_tx_proforma_tariff_no',
                    line: i
                }),
                price: price,
                quantity: quantity,
                weight: proformaRec.getSublistValue({
                    sublistId: 'recmachcustrecord_tx_proforma',
                    fieldId: 'custrecord_tx_proforma_weight',
                    line: i
                }) || 0,
                total_amount: parseFloat(quantity * price),
            });

            totalQty += parseInt(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_net_quantity',
                line: i
            }));
            totalWeight += parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_weight',
                line: i
            })) || 0;
            totalValue += parseFloat(quantity * price);
        }
        return {
            proformaLines: proformaLines,
            totalValue: totalValue.toFixed(2),
            totalQty: totalQty,
            totalWeight: totalWeight.toFixed(2)
        };
    };
    /**
     * Before Load Event
     * @param {*} scriptContext 
     * functionality: On Print Event, load subsidiary fields, create lines and totals, group by origin and total
     * functionality: On Edit Event, add Print button to open Suitelet for saving and printing
     */
    const beforeLoad = (scriptContext) => {
        const proformaId = scriptContext.newRecord.id;
        const form = scriptContext.form;
        const customerId = scriptContext.newRecord.getValue({ fieldId: 'custrecord_tx_proforma_customer' });

        if (scriptContext.type === scriptContext.UserEventType.PRINT && customerId) {
            const proformaRec = record.load({
                type: 'customrecord_tx_proforma',
                id: proformaId
            });
            const proformaLineCount = proformaRec.getLineCount({ sublistId: 'recmachcustrecord_tx_proforma' });
            //get locale for pdf url
            const locale = proformaRec.getValue({ fieldId: 'custrecord_tx_proforma_salesorder' }) ? 
                record.load({
                    type: record.Type.SALES_ORDER,
                    id: proformaRec.getValue({ fieldId: 'custrecord_tx_proforma_salesorder' })
                }).getValue({ fieldId: 'locale' }) : 'en_US';
            log.debug('Locale', locale);
            const pdfurl = url.resolveRecord({
                recordType: 'customrecord_tx_proforma',
                recordId: proformaId,
                isEditMode: false
            }) + `&pdf=1&locale=${locale}`;
            log.debug('PDF URL', pdfurl);
            //get delivery term and add to form
            const deliveryTerm = proformaRec.getValue({ fieldId: 'custbody_sta_uf_deliveryterm' });
            form.addField({ id: 'custpage_proforma_delivery_term', type: ui.FieldType.TEXT, label: 'Proforma Delivery Term' }).defaultValue = deliveryTerm;
            //end get delivery term and add to form

            // Get subsidiary fields and add to form
            const subsidiaryFields = getSubsidiaryField(customerId);
            log.debug('Subsidiary Fields', subsidiaryFields);
            form.addField({ id: 'custpage_proforma_mainaddress_text', type: ui.FieldType.LONGTEXT, label: 'Proforma Subsidiary Address' }).defaultValue = subsidiaryFields.mainaddress_text;
            form.addField({ id: 'custpage_proforma_busin', type: ui.FieldType.TEXT, label: 'Proforma Subsidiary Business ID' }).defaultValue = subsidiaryFields.busin;
            form.addField({ id: 'custpage_proforma_vat', type: ui.FieldType.TEXT, label: 'Proforma Subsidiary VAT' }).defaultValue = subsidiaryFields.vat;
            form.addField({ id: 'custpage_proforma_phone', type: ui.FieldType.TEXT, label: 'Proforma Subsidiary Phone' }).defaultValue = subsidiaryFields.phone;
            form.addField({ id: 'custpage_proforma_email', type: ui.FieldType.TEXT, label: 'Proforma Subsidiary Email' }).defaultValue = subsidiaryFields.email;
            //end Get subsidiary fields and add to form

            // Create lines and totals then add to form
            const proformaData = createLines(proformaRec, proformaLineCount);
            form.addField({ id: 'custpage_proforma_to_print', type: ui.FieldType.LONGTEXT, label: 'Proforma Data' }).defaultValue = JSON.stringify(proformaData.proformaLines);
            form.addField({ id: 'custpage_proforma_total', type: ui.FieldType.CURRENCY, label: 'Proforma Total' }).defaultValue = proformaData.totalValue;
            form.addField({ id: 'custpage_proforma_total_quantity', type: ui.FieldType.FLOAT, label: 'Proforma Total Qty' }).defaultValue = proformaData.totalQty;
            form.addField({ id: 'custpage_proforma_total_weight', type: ui.FieldType.FLOAT, label: 'Proforma Total Weight' }).defaultValue = proformaData.totalWeight;
            //end Create lines and totals then add to form

            // Group by origin then total and add to form
            const grouped = proformaData.proformaLines.reduce((acc, line) => {
                const key = line.origin;
                if (!acc[key]) {
                    acc[key] = { origin: key, total: 0 };
                }
                acc[key].total += line.total_amount || 0; // use total_amount
                return acc;
            }, {});
            const promoDataOrigin = Object.values(grouped);
            log.debug('Promo Data Origin', promoDataOrigin);
            form.addField({ id: 'custpage_proforma_total_orgin', type: ui.FieldType.LONGTEXT, label: 'Proforma Total by Origin' }).defaultValue = JSON.stringify(promoDataOrigin);
            //end Group by origin then total and add to form

            // removing prefix from your reference field
            const yourRefField = scriptContext.newRecord.getText({ fieldId: 'custrecord_tx_proforma_your_ref' }).toString();
            log.debug('Your Reference Field', yourRefField);
            const yourRef = yourRefField.split(':')[1]?.trim() || '';
            log.debug('Your Reference', yourRef);
            form.addField({ id: 'custpage_proforma_your_ref', type: ui.FieldType.TEXT, label: 'Proforma Your Reference' }).defaultValue = yourRef;
            //end removing prefix from your reference field

            // Log additional fields for debugging
            log.debug('custpage_proforma_mainaddress_text', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_mainaddress_text' }));
            log.debug('custpage_proforma_busin', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_busin' }));
            log.debug('custpage_proforma_vat', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_vat' }));
            log.debug('custpage_proforma_phone', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_phone' }));
            log.debug('custpage_proforma_email', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_email' }));
            log.debug('custpage_proforma_total', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_total' }));
            log.debug('custpage_proforma_total_quantity', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_total_quantity' }));
            log.debug('custpage_proforma_total_weight', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_total_weight' }));   
            log.debug('custpage_proforma_total_orgin', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_total_orgin' }));
            log.debug('custpage_proforma_to_print', scriptContext.newRecord.getValue({ fieldId: 'custpage_proforma_to_print' }));
            log.debug('proformaData', proformaData);
        }
        //enable Print & Save button on Edit mode
        /* if (scriptContext.type === scriptContext.UserEventType.EDIT) {
            const slUrl = '/app/accounting/print/hotprint.nl?regular=T&sethotprinter=T&formnumber=218&id=' + proformaId + '&label=Proforma&printtype=CUSTOMRECORD&trantype=CUSTOM&recordtype=customrecord_tx_proforma';
            const proformaLineCount = scriptContext.newRecord.getLineCount({ sublistId: 'recmachcustrecord_tx_proforma' });
            const rec = scriptContext.newRecord
            const lines = Array.from({ length: proformaLineCount }).map((_, i) => ({
                item: rec.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_description', line: i }),
                price: rec.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_price', line: i }),
                quantity: rec.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_net_quantity', line: i }),
                weight: rec.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_weight', line: i }),
                amount: rec.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_amount', line: i })
            }));
            log.debug('Lines for Suitelet', lines);
            const suiteletUrl = url.resolveScript({
                scriptId: 'customscript_proforma_print_invoice_rl',
                deploymentId: 'customdeploy_proforma_print_invoice_rl',
                params: {
                    proformaId: proformaId,
                    soId: soId,
                    slUrl: slUrl,
                    lines: JSON.stringify(lines)
                }
            });
            form.addButton({
                id: 'custpage_btn_print_proforma_invoice',
                label: 'Save & Print',
                group: 'save',
                functionName: 'window.open("' + suiteletUrl + '","_self")'
            });
        } */
    };
    return { beforeLoad };
});
