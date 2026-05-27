/**
 * @NApiVersion 2.x
 * @NScriptType UserEventScript
 * @NModuleScope SameAccount
 */
define(['N/search', 'N/ui/serverWidget', 'N/runtime', 'N/url'],

function(search, ui, runtime, url) {
   
    /**
     * Function definition to be triggered before record is loaded.
     *
     * @param {Object} scriptContext
     * @param {Record} scriptContext.newRecord - New record
     * @param {string} scriptContext.type - Trigger type
     * @param {Form} scriptContext.form - Current form
     * @Since 2015.2
     */
    function beforeLoad(scriptContext) {
    	if([scriptContext.UserEventType.PRINT].indexOf(scriptContext.type) >= 0 && scriptContext.newRecord.id){
    		var proformaSearch = search.load({id : 'customsearch2416'});
    		log.debug('columns', proformaSearch.columns);
    		var filterExpression = proformaSearch.filterExpression;
    		filterExpression.push("AND");
    		filterExpression.push(["internalid", "anyof", scriptContext.newRecord.id]);
    		
    		proformaSearch.filterExpression = filterExpression;
    		log.debug('filterExpression', proformaSearch.filterExpression);
    		log.debug("proformaSearch result count", proformaSearch.runPaged().count);
    		var proformaData = [];
    		proformaSearch.run().each(function(result){
    			log.debug('Row Debug', {
                    id: result.id,
                    values: result.getAllValues()
                });
                log.debug('COLUMNS Debug', {
                    id: result.id,
                    values: result.columns
                });

 
    			/* proformaData.push({
    				date : result.getValue({name: "trandate", summary: "GROUP"}),
    				tarif_desc : result.getValue({name: "custitem_tx_pim_tarif_descr", join: "item", summary: "GROUP"}),
    				origin : result.getValue({name: "custitem_tx_pim_countryoforigin", join: "item", summary: "GROUP"}),
    				tarif_code : result.getValue({name: "custitem_tx_tariff_pim", join: "item", summary: "GROUP"}),
    				amount : result.getValue({name: "fxamount", summary: "SUM"}),
    				amount_avg : result.getValue({name: "fxamount", summary: "AVG"}),
    				quantity : result.getValue({name: "quantity", summary: "SUM"}),
    				amount_total : (parseFloat(result.getValue({name: "fxamount", summary: "AVG"})) * parseFloat(result.getValue({name: "quantity", summary: "SUM"}))),
    				amount_unit : (parseFloat(result.getValue({name: "fxamount", summary: "SUM"})) / parseFloat(result.getValue({name: "quantity", summary: "SUM"}))),
    				weight : result.getValue({name: "custcol_tx_line_weight", summary: "SUM"}),
    				currency : result.getText({name: "currency", summary: "GROUP"}),
    				price_eur : result.getValue({name: "custcol_tx_orderline_purpriceeur", summary: "SUM"}),
    				tranid : result.getValue({name: "tranid", summary: "GROUP"})
    			}) */
                var sumAmount = 0;
                result.columns.forEach(function (col){
                    log.debug("LABEL",col.label);
                    if(col.label == 'Amount'){
                        sumAmount = parseFloat(result.getValue(col)) || 0;
                    }
                });
                const quantity = parseFloat(result.getValue({name: "quantity", summary: "SUM"})) || 0;
                //const sumAmount = parseFloat(result.getValue({name: "Amount"})) || 0;
                const avgFxAmount = parseFloat(result.getValue({name: "fxamount", summary: "AVG"})) || 0;
                log.debug("quantity", quantity);
                log.debug("sumAmount", sumAmount);
                log.debug("avgFxAmount", avgFxAmount);
                proformaData.push({
                    date: result.getValue({name: "trandate", summary: "GROUP"}),
                    tarif_desc: result.getValue({name: "custitem_tx_pim_tarif_descr", join: "item", summary: "GROUP"}),
                    origin: result.getValue({name: "custitem_tx_pim_countryoforigin", join: "item", summary: "GROUP"}),
                    tarif_code: result.getValue({name: "custitem_tx_tariff_pim", join: "item", summary: "GROUP"}),

                    amount: sumAmount,
                    quantity: quantity,

                    amount_total: avgFxAmount * quantity,
                    amount_unit: sumAmount / quantity,

                    weight: parseFloat(result.getValue({name: "custcol_tx_line_weight", summary: "SUM"})) || 0,
                    currency: result.getText({name: "currency", summary: "GROUP"}),
                    price_eur: parseFloat(result.getValue({name: "custcol_tx_orderline_purpriceeur", summary: "SUM"})) || 0,

                    tranid: result.getValue({name: "internalid", summary: "GROUP"})
                });
    			
    			return true;
			});
    		
			if(proformaData.length <= 0) return false;

    		var proformaField = scriptContext.form.addField({id : 'custpage_proforma_to_print',  type : ui.FieldType.LONGTEXT, label : 'Proforma Data' })
    		proformaField.defaultValue = JSON.stringify(proformaData);
    		
    		scriptContext.form.addField({id : 'custpage_proforma_total',  type : ui.FieldType.CURRENCY, label : 'Proforma Total' }).defaultValue =
    			proformaData.map(function(data){return data.amount}).reduce(function(total, amt){return parseFloat((total)?total:0) + parseFloat((amt)?amt:0)});
    		
    		scriptContext.form.addField({id : 'custpage_proforma_total_eur',  type : ui.FieldType.CURRENCY, label : 'Proforma Total EUR' }).defaultValue =
    			proformaData.map(function(data){return data.price_eur}).reduce(function(total, amt){return parseFloat((total)?total:0) + parseFloat((amt)?amt:0)});
    		
    		scriptContext.form.addField({id : 'custpage_proforma_total_quantity',  type : ui.FieldType.FLOAT, label : 'Proforma Total Qty' }).defaultValue =
    			proformaData.map(function(data){return data.quantity}).reduce(function(total, qty){return parseFloat((total)?total:0) + parseFloat((qty)?qty:0)});
    		
    		scriptContext.form.addField({id : 'custpage_proforma_total_weight',  type : ui.FieldType.FLOAT, label : 'Proforma Total Weight' }).defaultValue =
    			proformaData.map(function(data){return data.weight}).reduce(function(total, weight){return parseFloat((total)?total:0) + parseFloat((weight)?weight:0)});
    		
    		var totalByOrigin = [];
    		proformaData.map(function(data){return data.origin}).filter(function(origin, index, self){
    			return self.indexOf(origin) == index;
    		}).forEach(function(origin){
    			totalByOrigin.push({
    				origin : origin,
    				total : proformaData.filter(function(data){return data.origin == origin}).map(function(data){return data.amount}).reduce(function(total, amount_total){
        				return parseFloat((total)?total:0) + parseFloat((amount_total)?amount_total:0);
        			})
    			})
    		});
    		
    		scriptContext.form.addField({id : 'custpage_proforma_total_orgin',  type : ui.FieldType.LONGTEXT, label : 'Proforma Total by Origin' }).defaultValue = 
    			JSON.stringify(totalByOrigin);
    		
    		log.debug('custpage_proforma_total_orgin', scriptContext.newRecord.getValue({fieldId: 'custpage_proforma_total_orgin'}));
    		log.debug('custpage_proforma_to_print', scriptContext.newRecord.getValue({fieldId: 'custpage_proforma_to_print'}));
    		log.debug('proformaData', proformaData);
    	}
    	
    	if([scriptContext.UserEventType.VIEW].indexOf(scriptContext.type) >= 0){
    		
    		//var domainUrl = url.resolveDomain({ hostType: url.HostType.APPLICATION, accountId: runtime.accountId });
    		
    		//var slUrl = url.resolveScript({ scriptId : 'customscript_sta_tx_mark_itemsforpirntsl', deploymentId : 'customdeploy_sta_tx_mark_itemsforpirntsl', params : {offerId : scriptContext.newRecord.id } });
			
    		var slUrl = '/app/accounting/print/hotprint.nl?regular=T&sethotprinter=T&formnumber=143&trantype=salesord&&id='+ scriptContext.newRecord.id +'&label=Sales+Order&printtype=transaction';
    		
    		scriptContext.form.addButton({ id : 'custpage_print_proforma', label : 'Print Proforma', functionName : '(function(){window.open("'+slUrl+'", "_blank");} )()'});
    	}
    }

    /**
     * Function definition to be triggered before record is loaded.
     *
     * @param {Object} scriptContext
     * @param {Record} scriptContext.newRecord - New record
     * @param {Record} scriptContext.oldRecord - Old record
     * @param {string} scriptContext.type - Trigger type
     * @Since 2015.2
     */
    function beforeSubmit(scriptContext) {

    }

    /**
     * Function definition to be triggered before record is loaded.
     *
     * @param {Object} scriptContext
     * @param {Record} scriptContext.newRecord - New record
     * @param {Record} scriptContext.oldRecord - Old record
     * @param {string} scriptContext.type - Trigger type
     * @Since 2015.2
     */
    function afterSubmit(scriptContext) {

    }

    return {
        beforeLoad: beforeLoad,
        /*beforeSubmit: beforeSubmit,
        afterSubmit: afterSubmit*/
    };
    
});