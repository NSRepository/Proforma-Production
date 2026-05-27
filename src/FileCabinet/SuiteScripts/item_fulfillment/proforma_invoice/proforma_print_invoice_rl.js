/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/render', 'N/record', 'N/log'], (render, record, log) => {

    const onRequest = (context) => {
        try {
            const proformaId = context.request.parameters.proformaId;
            const so = context.request.parameters.soId;
            const pdfurl = context.request.parameters.slUrl;
            const proformaLines = context.request.parameters.lines ? JSON.parse(context.request.parameters.lines) : [];
            log.debug('Proforma Lines', proformaLines);
            log.debug('Proforma ID', proformaId);
            log.debug('Sales Order ID', so);
            log.debug('PDF URL', pdfurl);

            if (!proformaId) {
                context.response.write("Missing parameter: proformaId");
                return;
            }
            const proformaRecord = record.load({
                type: 'customrecord_tx_proforma',
                id: proformaId
            });
            const proformaLineCount = proformaRecord.getLineCount({ sublistId: 'recmachcustrecord_tx_proforma' });
            log.debug('Proforma Line Count', proformaLineCount);
            const lines = Array.from({ length: proformaLineCount }).map((_, i) => ({
                    item: proformaRecord.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_description', line: i }),
                    price: proformaRecord.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_price', line: i }),
                    quantity: proformaRecord.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_net_quantity', line: i }),
                    weight: proformaRecord.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_weight', line: i }),
                    amount: proformaRecord.getSublistValue({ sublistId: 'recmachcustrecord_tx_proforma', fieldId: 'custrecord_tx_proforma_amount', line: i })
                }));
            log.debug('Proforma Record Loaded', proformaRecord);
            lines.forEach(line => {
                const matchLine = proformaLines.find(l => l.item === line.item);
                if (matchLine) {
                    proformaRecord.setSublistValue({
                        sublistId: 'recmachcustrecord_tx_proforma',
                        fieldId: 'custrecord_tx_proforma_price',
                        line: lines.indexOf(line),
                        value: matchLine.price
                    });
                    proformaRecord.setSublistValue({
                        sublistId: 'recmachcustrecord_tx_proforma',
                        fieldId: 'custrecord_tx_proforma_net_quantity',
                        line: lines.indexOf(line),
                        value: matchLine.quantity
                    });
                    proformaRecord.setSublistValue({
                        sublistId: 'recmachcustrecord_tx_proforma',
                        fieldId: 'custrecord_tx_proforma_weight',
                        line: lines.indexOf(line),
                        value: matchLine.weight
                    });
                    proformaRecord.setSublistValue({
                        sublistId: 'recmachcustrecord_tx_proforma',
                        fieldId: 'custrecord_tx_proforma_amount',
                        line: lines.indexOf(line),
                        value: matchLine.amount
                    });
                    proformaRecord.setSublistValue({
                        sublistId: 'recmachcustrecord_tx_proforma',
                        fieldId: 'custrecord_tx_proforma_amount',
                        line: lines.indexOf(line),
                        value: parseFloat(matchLine.price) * parseInt(matchLine.quantity)
                    });
                }
            });
            const proformaRecordId = proformaRecord.save();
            log.debug('Proforma Record Saved', proformaRecordId);
            context.response.write(`
                <html>
                <body>
                    <script>
                        window.open('${pdfurl}', '_blank');
                    </script>
                    Redirecting...
                </body>
                </html>
            `);
        } catch (e) {
            log.error('Suitelet Error', e);
            context.response.write("Error generating PDF: " + e.message);
        }
        };

        return { onRequest };
    });
