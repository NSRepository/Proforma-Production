/**
 * @NApiVersion 2.1
 * @NModuleScope Public
 * handles UI operations for Proforma Invoices
 */
define(['N/ui/serverWidget', './ProformaSearchService','N/log','N/record'
], (ui, searchService, log, record) => {
    /**
     * Adds fields to the PDF form.
     * @param {*} param0 - The form and Proforma information.
     * @return {void} - creating additional fields for Advanced PDF Template
     */
    const addFieldforPDF = ({ form, jsonProformaContext }) => {
        jsonProformaContext = jsonProformaContext || {};
        log.debug({
            title: 'SearchService - addFieldforPDF()',
            details: jsonProformaContext || 'No Proforma Context Data'
        });
        // --- SAFE EXTRACT WITH DEFAULTS ---
        var totalAmount   = jsonProformaContext.totalAmount ?? '';
        var proformaLines = jsonProformaContext.proformaLines ?? [];
        var totalQty      = jsonProformaContext.totalQty ?? '';
        var totalWeight   = jsonProformaContext.totalWeight ?? '';
        var promoOrigin   = jsonProformaContext.promoDataOrigin ?? {};
        var proformaPackage = jsonProformaContext.proformaPackage ?? [];
        form.addField({ id: 'custpage_proforma_total_amount', type: ui.FieldType.FLOAT, label: 'Proforma Total Amount' }).defaultValue = totalAmount;
        form.addField({ id: 'custpage_proforma_lines', type: ui.FieldType.LONGTEXT, label: 'Proforma Lines' }).defaultValue = JSON.stringify(proformaLines);
        form.addField({ id: 'custpage_proforma_total_quantity', type: ui.FieldType.FLOAT, label: 'Proforma Total Qty' }).defaultValue = totalQty;
        form.addField({ id: 'custpage_proforma_total_weight', type: ui.FieldType.FLOAT, label: 'Proforma Total Weight' }).defaultValue = totalWeight;
        form.addField({ id: 'custpage_proforma_total_origin', type: ui.FieldType.LONGTEXT, label: 'Proforma Total by Origin' }).defaultValue = JSON.stringify(promoOrigin);
        form.addField({ id: 'custpage_proforma_package_lines', type: ui.FieldType.LONGTEXT, label: 'Proforma Package' }).defaultValue = JSON.stringify(proformaPackage);
    };
    /**
     * Renders the Proforma Invoice UI.
     * @param {*} param0 - The form, record, and request parameters.
     * @return {void} - Renders the Proforma Invoice UI
     */
    const render = ({ form, record, requestParams }) => {
        record.setValue({
            fieldId: 'customform',
            value: 218 // Proforma Invoice Form
        });
        const sublist = form.addSublist({
            id: 'custpage_fulfillment_list',
            type: ui.SublistType.LIST,
            label: 'Item Fulfillments'
        });
        sublist.addMarkAllButtons();
        addFields(sublist);
        const results = searchService.findFulfillments({
            requestParams
        });
        populate(sublist, results);
        form.clientScriptModulePath = './proforma_save_print_cs.js';

    };
    /**
     * Adds fields to the sublist.
     * @param {*} sublist 
     */
    const addFields = (sublist) => {
        sublist.addField({ id: 'custpage_select', type: ui.FieldType.CHECKBOX, label: 'Select' });
        sublist.addField({ id: 'tranid', type: ui.FieldType.TEXT, label: 'Fulfillment #' });
        sublist.addField({ id: 'internalid', type: ui.FieldType.TEXT, label: 'Internal ID' })
            .updateDisplayType({ displayType: ui.FieldDisplayType.HIDDEN });
        sublist.addField({ id: 'trandate', type: ui.FieldType.DATE, label: 'Date' });
        sublist.addField({ id: 'status', type: ui.FieldType.TEXT, label: 'Status' });
        sublist.addField({ id: 'location', type: ui.FieldType.TEXT, label: 'Location' });
    };
    /**
     * Populates the sublist with fulfillment data.
     * @param {*} sublist 
     * @param {*} results
     */
    const populate = (sublist, results) => {
        results.forEach((r, i) => {
            sublist.setSublistValue({ id: 'tranid', line: i, value: r.tranid });
            sublist.setSublistValue({ id: 'internalid', line: i, value: r.id });
            sublist.setSublistValue({ id: 'trandate', line: i, value: r.date });
            sublist.setSublistValue({ id: 'status', line: i, value: r.status });
            if (r.location) {
                sublist.setSublistValue({ id: 'location', line: i, value: r.location });
            }
        });
    };

    return { render, addFieldforPDF };
});
