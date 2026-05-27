/**
 * 
 * 
 * @NApiVersion 2.1
 * @NModuleScope Public
 * @description - handles record operations for Proforma Invoices
 * @typedef {function} ProformaPdfContext
 */

define(['N/record', 'N/log', 'N/search', 'N/redirect',
    './proforma_tx_search_helper.js', './proforma_tx_country_iso.js',
], (record, log, search, _redirect, proformaSearchService, isoToId) => {
    /**
     * Get the selected item fulfillments from the current record.
     * @param {*} param - The current record context.
     * @returns {Array} - An array of selected item fulfillment IDs.
     * 
     */
    const getSelectedFulfillments = ({ currentRecord }) => {
        const count = currentRecord.getLineCount({
            sublistId: 'custpage_fulfillment_list'
        });
        let selectedFulfillments = [];
        for (let i = 0; i < count; i++) {
            const selected = currentRecord.getSublistValue({
                sublistId: 'custpage_fulfillment_list',
                fieldId: 'custpage_select',
                line: i
            });

            if (selected === 'T') {
                const fulfillmentId = currentRecord.getSublistValue({
                    sublistId: 'custpage_fulfillment_list',
                    fieldId: 'internalid',
                    line: i
                });
                selectedFulfillments.push(fulfillmentId);
            }
        }
        log.debug({
            title: 'RecordService - getSelectedFulfillments()',
            details: 'SELECTED FULFILLMENTS: ' + selectedFulfillments
        });
        return selectedFulfillments;
    };


    /**
     * @description Adds Proforma lines from selected item fulfillments to the parent Proforma record.
     * @param {*} param - The parent Proforma record ID and item fulfillment IDs.
     * @returns {number|boolean} - The number of lines added or false on failure.
     * @version 1.0
     * @totalcost 225 governance for 27 lines added
     */
    const addProformaLinesFromFulfillments = ({ parentId, itemFulfillmentIds }) => {
        var proformaData = [];
        if (!itemFulfillmentIds || itemFulfillmentIds.length === 0) {
            log.audit({
                title: 'No item fulfillment IDs provided',
                details: {
                    file: 'ProformaRecordService.js',
                    function: 'addProformaLinesFromFulfillments',
                    paramas: { parentId, itemFulfillmentIds }
                }
            });
            return false;
        }
        if (!parentId) {
            log.audit({
                title: 'No parent ID provided',
                details: {
                    file: 'ProformaRecordService.js',
                    function: 'addProformaLinesFromFulfillments',
                    paramas: { parentId, itemFulfillmentIds }
                }
            });
            return false;
        }
        log.debug({
            title: 'Adding Proforma Lines from Fulfillments',
            details: {
                file: 'ProformaRecordService.js',
                function: 'addProformaLinesFromFulfillments',
                paramas: { parentId, itemFulfillmentIds }
            }
        });
        /**
         * start creating proforma lines
         */
        try {
            const proformaChild = record.create({
                type: 'customrecord_tx_proforma_line',
                isDynamic: true
            });
            let results = proformaSearchService.searchLineItemsFulfillments(itemFulfillmentIds);
            log.debug('results', results);
            let lineCounter = 0;
            results.forEach((result) => {

                if (!result) {
                    log.audit('No line items found for the selected fulfillments');
                    return;
                }

                let sumAmount = 0;
                let discountedAmount = 0;
                let discount = 0;
                result.columns.forEach(function (col) {
                    const value = result.getValue(col);
                    log.debug(col.label, value);

                    if (col.label === 'Amount') { sumAmount = parseFloat(value) || 0; }
                    if (col.label === 'Discount') { discount = parseFloat(value) || 0; }
                    if (col.label === 'Amount (Discount inc.)') { discountedAmount = parseFloat(value) || 0; }

                });

                const quantity = parseFloat(result.getValue({ name: "quantity", summary: "SUM" })) || 0;
                const avgFxAmount = parseFloat(result.getValue({ name: "fxamount", summary: "AVG" })) || 0;

                const amountTotal = avgFxAmount * quantity;
                const amountUnit = quantity ? (discountedAmount / quantity) : 0;

                const date = result.getValue({ name: "trandate", summary: "GROUP" });
                const tarifDesc = result.getValue({ name: "custitem_tx_pim_tarif_descr", join: "item", summary: "GROUP" });
                const origin = result.getValue({ name: "custitem_tx_pim_countryoforigin", join: "item", summary: "GROUP" });
                const tarifCode = result.getValue({ name: "custitem_tx_tariff_pim", join: "item", summary: "GROUP" });
                const weight = parseFloat(result.getValue({ name: "custcol_tx_line_weight", summary: "SUM" })) || 0;
                const currency = result.getText({ name: "currency", summary: "GROUP" });
                const priceEur = parseFloat(result.getValue({ name: "custcol_tx_orderline_purpriceeur", summary: "SUM" })) || 0;
                const tranid = result.getValue({ name: "internalid", summary: "GROUP" });

                log.debug('Processed Line', {
                    date,
                    tarifDesc,
                    origin,
                    tarifCode,
                    quantity,
                    sumAmount,
                    amountTotal,
                    discountedAmount,
                    discount
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma',
                    value: parentId
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_tariff_no',
                    value: tarifCode
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_description',
                    value: tarifDesc
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_origin',
                    value: origin
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_net_quantity',
                    value: quantity
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_amount',
                    value: discountedAmount
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_weight',
                    value: weight
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_price',
                    value: amountUnit
                });

                proformaChild.setValue({
                    fieldId: 'custrecord_tx_proforma_line_fulfillment',
                    value: itemFulfillmentIds
                });

                proformaChild.save();

                lineCounter += 1;
            });
            log.debug({ title: 'Number of Proforma Child Records Created', details: { count: lineCounter } });
            return lineCounter;
        } catch (e) {
            log.debug({
                title: 'Error creating Proforma Child Records',
                details: {
                    name: e.name,
                    error: e.message,
                    stack: e.stack
                }
            });
            return false;
        }
    };
    /**
     * @description Calculates totals, line details, and origin calculations for a Proforma record.
     * @param {*} - The Proforma record ID and type.
     * @typedef {function} proformaPdfContext
     * @returns {Object} - An object containing total amount, total quantity, total weight, proforma lines, and promo data by origin.
     * @version 1.0
     * @totalcost 50 governance
     */
    const proformaPdfContext = ({ id, type }) => {
        if (!id || !type) {
            log.audit('No ID or type provided for Proforma record');
            return;
        }
        log.debug({
            title: 'Calculating Totals, Line Details for pdf, and Origin Calculations',
            details: {
                file: 'ProformaRecordService.js',
                function: 'getTotals',
                params: { id, type }
            }
        });
        let proformaPackage = [];
        let proformaRec = record.load({ type, id });
        const cargoson = JSON.parse(proformaRec.getValue('custrecord_tx_proforma_cargoson_json'));
        var rows = JSON.parse(cargoson.shipment.rows_attributes);
        log.debug('ROW', rows);
        rows.forEach(function (row, index) {
            proformaPackage.push({
                packageName: 'package ' + index + 1,
                quantity: row.quantity,
                weight: row.weight,
                packageType: row.package_type,
                description: row.description

            });
            log.debug('Row ' + index, {
                packageName: 'package ' + index + 1,
                quantity: row.quantity,
                weight: row.weight,
                packageType: row.package_type,
                description: row.description
            });
        });
        const lineCount = proformaRec.getLineCount({ sublistId: 'recmachcustrecord_tx_proforma' });
        let totalAmount = 0;
        let totalQty = 0;
        let totalWeight = 0.00;
        let proformaLines = [];
        let totalPrice = 0;
        for (let i = 0; i < lineCount; i++) {
            let price = parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_price',
                line: i
            })) || 0;
            let quantity = parseInt(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_net_quantity',
                line: i
            })) || 0;
            let weight = parseFloat(proformaRec.getSublistValue({
                sublistId: 'recmachcustrecord_tx_proforma',
                fieldId: 'custrecord_tx_proforma_weight',
                line: i
            })) || 0;
            totalPrice = price * quantity;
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
                tariffno: proformaRec.getSublistValue({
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
                totalPrice: totalPrice
            });

            totalQty += quantity || 0;
            totalWeight += weight || 0;
            totalAmount += totalPrice || 0;
        }
        // Group by origin then total and add to form
        const grouped = proformaLines.reduce((acc, line) => {
            const key = line.origin;
            if (!acc[key]) {
                acc[key] = { origin: key, total: 0 };
            }
            acc[key].total += line.totalPrice || 0;
            return acc;
        }, {});
        let promoDataOrigin = Object.values(grouped);
        return {
            totalAmount: totalAmount.toFixed(2),
            totalQty: totalQty.toFixed(2),
            totalWeight: totalWeight.toFixed(2),
            proformaLines: proformaLines,
            promoDataOrigin: promoDataOrigin,
            proformaPackage: proformaPackage,
        };
    };

    /**
     * 
     * @description Cargoon Json
     */

    const updateProformaBasedOnCargoson = ({ recType, recId }) => {
        try {
            const proformaNewRecord = record.load({
                type: recType,
                id: recId
            });
            let updatedRecord;
            const cargoSonId = proformaNewRecord.getValue('custrecord_tx_progorma_cargoson');
            if (cargoSonId) {
                const cargoson = JSON.parse(proformaNewRecord.getValue('custrecord_tx_proforma_cargoson_json'));
                var rows = JSON.parse(cargoson.shipment.rows_attributes);
                log.debug('ROW', rows);
                //TODO clarify if the the package is multiple. if yes we need to create child custom record for packages
                rows.forEach(function (row, index) {
                    proformaNewRecord.setValue({
                        fieldId: 'custrecord_tx_proforma_package_quantity',
                        value: row.quantity
                    });
                    proformaNewRecord.setValue({
                        fieldId: 'custrecord_tx_proforma_package_weight',
                        value: row.weight
                    });
                    log.debug('Row ' + index, {
                        package: 'package ' + index + 1,
                        quantity: row.quantity,
                        weight: row.weight
                    });
                });
                const sublistId = proformaNewRecord.getValue('custrecord_tx_proforma_subsidiary');
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_date',
                    value: parseDDMMYYYY(cargoson.shipment.s_date)
                });
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_number',
                    value: cargoson.shipment.s_tranid

                });
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_number',
                    value: cargoson.shipment.s_tranid
                });
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_delivery_term',
                    value: getTerms(sublistId, cargoson.shipment.terms)
                });
                //INVOICE ADDRESS
                const invoiceAddObj = {
                    name: "Invoice Address for proforma " + recId,
                    proformaId: recId,
                    addType: 1,
                    add1: cargoson.shipment.s_addr1 || "",
                    add2: cargoson.shipment.s_addr2 || "",
                    city: cargoson.shipment.s_city,
                    zip: cargoson.shipment.s_zip,
                    country: cargoson.shipment.s_country
                };
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_inv_address',
                    value: formatInvoiceAddress(invoiceAddObj)
                });
                log.debug({ title: 'INVOICE ADDRESS', details: invoiceAddObj });
                const invAddressId = createProformaAddress(invoiceAddObj);
                log.debug('invAddressId', invAddressId);
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_inv_add_select',
                    value: invAddressId
                });
                //BILLING ADDRESS
                const billingAddObj = {
                    name: "Billing Address for proforma " + recId,
                    proformaId: recId,
                    addType: 2,
                    add1: cargoson.shipment.d_addr1 || "",
                    add2: cargoson.shipment.d_addr2 || "",
                    city: cargoson.shipment.d_city,
                    zip: cargoson.shipment.d_zip,
                    country: cargoson.shipment.d_country
                };
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_ship_address',
                    value: formatInvoiceAddress(billingAddObj)
                });

                log.debug({ title: 'BILLING ADDRESS', details: billingAddObj });
                const billingAddressId = createProformaAddress(billingAddObj);
                log.debug('billingAddressId', billingAddressId);
                proformaNewRecord.setValue({
                    fieldId: 'custrecord_tx_proforma_ship_add_select',
                    value: billingAddressId
                });
                updatedRecord = proformaNewRecord.save();
            }
            return updatedRecord;
        } catch (e) {
            log.debug({
                title: 'Error creating Proforma Child Records',
                details: {
                    name: e.name,
                    error: e.message,
                    stack: e.stack
                }
            });
            return false;
        }
    };
    /**
     * 
     * @description Creating Proforma Address
     */
    const createProformaAddress = (addObj) => {
        log.debug({ title: 'ADDRESS', details: addObj });
        try {
            const proformaAdd = record.create({
                type: 'customrecord_tx_proforma_address',
                isDynamic: true
            });
            //invoice
            proformaAdd.setValue({
                fieldId: 'name',
                value: addObj.name
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_link', //proforma id
                value: addObj.proformaId
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_type',
                value: addObj.addType
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_1',
                value: addObj.addr1
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_2',
                value: addObj.addr2
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_city',
                value: addObj.city
            });
            proformaAdd.setValue({
                fieldId: 'custrecord_tx_proforma_address_zip',
                value: addObj.zip
            });

            log.debug({
                title: 'ISO MAPPING INTO cargoson country',
                details: isoToId.ISO_TO_COUNTRY[addObj.country.toUpperCase()]
            })
            const countrId = isoToId.ISO_TO_COUNTRY[addObj.country.toUpperCase()] || "";
            if (countrId) {
                proformaAdd.setValue({
                    fieldId: 'custrecord_tx_proforma_address_country',
                    value: countrId
                });
            }

            const addressId = proformaAdd.save();
            return addressId;
            //TODO clarify regarding the state/province
        } catch (e) {
            log.debug({
                title: 'Create Address',
                details: {
                    name: e.name,
                    error: e.error,
                    stack: e.stack
                }

            });
        }
    };

    //
    const formatInvoiceAddress = (addr) => {
        var lines = [];

        if (addr.add1) lines.push(addr.add1);
        if (addr.add2) lines.push(addr.add2);

        var cityZip = [];
        if (addr.city) cityZip.push(addr.city);
        if (addr.zip) cityZip.push(addr.zip);

        if (cityZip.length) {
            lines.push(cityZip.join(' '));
        }

        if (addr.country) lines.push(addr.country);

        return lines.join('\n');
    }


    const parseDDMMYYYY = (dateStr) => {
        var parts = dateStr.split('/');
        return new Date(
            Number(parts[2]),      // year
            Number(parts[1]) - 1,  // month (0-based)
            Number(parts[0])       // day
        );
    };

    const getTerms = (subsidiaryId, terms) => {
        let termId = null;
        search.create({
            type: 'customrecord_sta_uf_deliveryterms',
            filters: [
                ['custrecord_sta_ufds_subsidiary', 'anyof', subsidiaryId]
            ],
            columns: [
                'internalid',
                'custrecord_sta_ufds_termcode'
            ]
        }).run().each(function (result) {
            const termCode = result.getValue({
                name: 'custrecord_sta_ufds_termcode'
            }); // e.g. 'DDP'
            if (termCode === terms) {
                termId = result.getValue({
                    name: 'internalid'
                });
                return false; // STOP search
            }
            return true; // CONTINUE
        });
        return termId;
    };

    const createProforma = ({ context }) => {
        try {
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
            const packInformation = proformaSearchService.getPackageData(fulfillmentRecord.id);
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
            }
            const ifId = fulfillmentRecord.id;
            proformaRecord.setValue({
                fieldId: 'custrecord_tx_proforma_itemfulfillment',
                value: ifId,
            });
            const proformaId = proformaRecord.save();
            if (!proformaId) {
                log.error('Failed to create Proforma record', {
                    fulfillmentId: fulfillmentRecord.id
                });
                return false;
            } else {
                log.debug('Proforma record created successfully', {
                    proformaId,
                    fulfillmentId: fulfillmentRecord.id
                });
                record.submitFields({
                    type: fulfillmentRecord.type,
                    id: fulfillmentRecord.id,
                    values: {
                        custbody_proforma_tx: proformaId
                    }
                });
                log.debug('Fulfillment record updated with Proforma ID', {
                    fulfillmentId: fulfillmentRecord.id,
                    proformaId
                });
            }

            return proformaId;
        } catch (e) {
            log.error('Error in createProforma', {
                name: e.name,
                message: e.message,
                stack: e.stack
            });
            return false;
        }
    };
    return ({
        getSelectedFulfillments,
        addProformaLinesFromFulfillments,
        proformaPdfContext,
        updateProformaBasedOnCargoson,
        createProforma
    });
});
