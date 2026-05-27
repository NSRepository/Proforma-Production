/**
 * @NApiVersion 2.x
 * @NScriptType Restlet
 * @NModuleScope SameAccount
 */
define(['N/record', 'N/search'],
/**
 * @param {record} record
 * @param {search} search
 */
function(record, search) {
   
    /**
     * Function called upon sending a GET request to the RESTlet.
     *
     * @param {Object} requestParams - Parameters from HTTP request URL; parameters will be passed into function as an Object (for all supported content types)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.1
     */
    function doGet(requestParams) {
    	
		log.debug('***START***');
    	log.debug(arguments.callee.name, requestParams);
    	
    	var pageSize = (requestParams.pageSize) ? parseInt(requestParams.pageSize) : 5;
    	var pageNumber = (requestParams.pageNumber) ? parseInt(requestParams.pageNumber) : 0;
    	var nextPage = parseInt(pageNumber); nextPage++;
    	log.debug(arguments.callee.name, 'pageSize='+pageSize+';pageNumber='+pageNumber+';nextPage='+nextPage);
    	var orderId = requestParams.orderId;

 		var orderSearch = search.load({ id: 'customsearch_sta_devtail_neworder_4'});
 		log.debug('filterExpression',orderSearch.filterExpression);
 		log.debug("orderSearch result count",orderSearch.runPaged().count);
 		if(orderId){
 			orderSearch.filterExpression = [["idtext", "is", orderId],
			//["custrecord_sta_dx_do_devtailor","is","F"], "AND", ["isinactive","is","F"],
			"AND", ["custrecord_sta_tx_do_designer","noneof","@NONE@"],
			"AND", ["custrecord_sta_tx_do_grabbed","isnotempty",""]
		];

 			//pageSize = 1;
 			log.debug('filterExpression',orderSearch.filterExpression);
 		}
 		
		var orderSearchPagedResults = orderSearch.runPaged({ pageSize: pageSize });
		var pageCount = orderSearchPagedResults.pageRanges.length;
		
		log.debug(orderSearch.runPaged().count);
		
		var responseObj = [];
		if(orderSearch.runPaged().count > 0){
			orderSearchPagedResults.fetch({
				index: pageNumber
			}).data.forEach(function(result){
				var headerObj = {
					internalid 	: result.id,
					id 			: result.getValue({name: 'name'}),
					cust_id 	: result.getValue({name: 'entityid', join: 'CUSTRECORD_STA_TX_DO_CUSTNAME'}),
					custname 	: result.getText({name: 'custrecord_sta_tx_do_custname'}),
					type 		: result.getText({name: 'custrecord_sta_tx_do_type'}),
					salesrep 	: result.getText({name: 'custrecord_sta_tx_do_salesrep'}),
					designer 	: result.getText({name: 'custrecord_sta_tx_do_designer'}),
					grabbed 	: result.getValue({name: 'custrecord_sta_tx_do_grabbed'}),
					prevorder 	: result.getValue({name: 'custrecord_sta_tx_do_prevorder'}),
					devtailor 	: result.getValue({name: 'custrecord_sta_dx_do_devtailor'}),
					isNewProcess : result.getValue({name: 'custrecord_sta_tx_newdoprocess'}),
					lines 		: []
				};
				responseObj.push(headerObj);
				return true;
			})
			
			
			
			var orderDesignSearch = search.load({ id: 'customsearch_sta_devtail_neworder_5'});
			orderDesignSearch.filterExpression = [["custrecord_sta_tx_itemdesign_do", "anyof", responseObj.map(function(response){return response.internalid})],
												"AND", ["isinactive","is","F"], 
												"AND", ["custrecord_sta_tx_itemdesign_prodtype","noneof","1"]	,
												"AND", ["custrecord_sta_tx_itemdesign_do.custrecord_sta_dx_do_devtailor","is"," F"],
												//"AND", ["custrecord_sta_tx_itemdesign_appr","noneof","3"],
												"AND", ["custrecord_sta_tx_itemdesign_do.custrecord_sta_tx_do_designer","noneof","@NONE@"],
												"AND", ["custrecord_sta_tx_itemdesign_do.custrecord_sta_tx_do_grabbed","isnotempty",""]]
			
			log.debug('filterExpression', orderDesignSearch.filterExpression);
			var searchResultCount = orderDesignSearch.runPaged().count;
			log.debug("orderDesignSearch result count",searchResultCount);
			var orderDesignSearchPagedResults = orderDesignSearch.runPaged({ pageSize: 100 });
			orderDesignSearchPagedResults.pageRanges.forEach(function(page){
				orderDesignSearchPagedResults.fetch({
					index: page.index
				}).data.forEach(function(result){
					responseObj.filter(function(response){return response.internalid == result.getValue('custrecord_sta_tx_itemdesign_do')}).forEach(function(response){
						response.lines.push({
							design_id 			: result.getValue({name: 'name'}),
							model_id 			: result.getValue({name: 'custrecord_sta_tx_itemdesign_modelid'}),
							design_name 		: result.getValue({name: 'custrecord_sta_tx_itemdesign_name'}),
							design_status 		: result.getText({name: 'custrecord_sta_tx_itemdesign_appr'}),
							model_display_name 	: result.getValue({name: 'custrecord_sta_tx_itemdesign_parentitem'}),
							gender				: result.getValue({name: "custitem_sta_tx_gender", join: "CUSTRECORD_STA_TX_ITEMDESIGN_GENERICITEM"}),
							skip				: false
						})
					});
					
					return true;
				})
			});
			//log.debug('responseObj', responseObj);

			responseObj.filter(function(response){return !response.isNewProcess;}).forEach(function(response){
				/* response.lines.filter(function(line){return line.gender == "1";}).map(function(line){return line.model_id;}).forEach(function(model){
					log.debug('model', model)
					modelIdObj.push({model_id : model})
				}); */

				response.lines.forEach(function(line, i, lines){
					if(line.gender == "1"){
						log.debug(line.model_id, lines.filter(function(line2){return line2.gender != "1" &&  line2.model_id && line.model_id.substring(0,line2.model_id.length) == line2.model_id && line2.design_name == line.design_name}));
						if(lines.filter(function(line2){return line2.gender != "1" &&  line2.model_id &&  line.model_id.substring(0,line2.model_id.length) == line2.model_id && line2.design_name == line.design_name && line2.design_status != "Rejected"}).length > 0){
							line.skip = true;
						}
					}
				});
			});

			var modelIdObj = [];
			responseObj.forEach(function(response){
				response.lines.filter(function(line){return (response.isNewProcess || (!response.isNewProcess && !line.skip)) && line.gender == "1";}).map(function(line){return line.model_id;}).forEach(function(model){
					//log.debug('model', model)
					modelIdObj.push({model_id : model})
				});
			});
			log.debug('modelIdObj', modelIdObj)
			var modelFilter = [];
			modelIdObj.map(function(line){return line.model_id;}).forEach(function(model_id){
				modelFilter.push(["custitem_sta_tx_model_id","startswith", model_id]);
				modelFilter.push("OR");
			})

			modelFilter.pop();

			if(modelIdObj.length > 0){
				var itemSearchObj = search.create({
					type: "item",
					filters:[["custitem_sta_tx_intermediate_checkbox","is","F"], 
					   "AND", ["isinactive","is","F"], 
					   "AND", ["custitem_sta_tx_offeritem","is","T"], 
					   //"AND", ["custitem_sta_tx_model_id","startswith", modelIdObj.map(function(line){return line.model_id;})], 
					   "AND", modelFilter,
					   "AND", ["custitem_sta_tx_gender","noneof","1"]],
					columns:[
							 "custitem_tx_item_image_one",
							 "itemid",
							 "displayname",
							 "salesdescription",
							 "custitem_sta_tx_design_number",
							 "parent",
							 "custitem_sta_tx_prod_status",
							 "custitem_sta_tx_size_scale",
							 "custitem_sta_tx_model_id"
						  ]
				 });
				 
				 var searchResultCount = itemSearchObj.runPaged().count;
				 log.debug("itemSearchObj result count",searchResultCount);
				 itemSearchObj.run().each(function(result){
					// .run().each has a limit of 4,000 results
					log.debug(result.id, result.getValue("custitem_sta_tx_model_id"));
					 modelIdObj.filter(function(model){return model.model_id == result.getValue("custitem_sta_tx_model_id")}).forEach(function(model){
						 model.model_display_name = result.getValue("displayname")
					 });			
					return true;
				 });
				 
				 responseObj.forEach(function(response){
					 response.lines.filter(function(line){return line.gender == "1" && !line.skip;}).forEach(function(line){
						 
						 modelIdObj.filter(function(model){return model.model_id == line.model_id && model.model_display_name;}).forEach(function(model){
							 line.model_display_name = model.model_display_name;
						 })
					 });
				 }); 
			}

			/* responseObj.forEach(function(response){
				log.debug('skipped', response.lines.filter(function(line){return line.skip;}).map(function(line){return line.design_id}))
				response.lines = response.lines.filter(function(line){return !line.skip;});
			}) */
		}
		
		return {
			pageNumber : pageNumber,
			pageCount : pageCount,
			nextPage : nextPage,
			lastPage : (pageCount == nextPage),
			pageSize : pageSize,
			totalCount : orderSearch.runPaged().count,
			orders 	: responseObj
			
		};
		
    	log.debug('***END***');
    }

    /**
     * Function called upon sending a PUT request to the RESTlet.
     *
     * @param {string | Object} requestBody - The HTTP request body; request body will be passed into function as a string when request Content-Type is 'text/plain'
     * or parsed into an Object when request Content-Type is 'application/json' (in which case the body must be a valid JSON)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
    function doPut(requestBody) {
    	return {success : true, message : "RESTlet endpoint PUT method unavailable."}
    }


    /**
     * Function called upon sending a POST request to the RESTlet.
     *
     * @param {string | Object} requestBody - The HTTP request body; request body will be passed into function as a string when request Content-Type is 'text/plain'
     * or parsed into an Object when request Content-Type is 'application/json' (in which case the body must be a valid JSON)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
    function doPost(requestBody) {
    	log.debug('***START***');    	
    	log.debug(arguments.callee.name, requestBody);

    	try{
			var integLog = record.create({type : 'customrecord_devtailor_integ_log'});
			integLog.setValue('custrecord_devtailor_integ_log_body', JSON.stringify(requestBody));
			integLog.save();
		}catch(e){
			log.debug(e.name, e.message);
			return e;
		}
		
    	return {
			success : true,
			message : "Orders are currently being updated."
			
		}
    	log.debug('***END***');
    }

    /**
     * Function called upon sending a DELETE request to the RESTlet.
     *
     * @param {Object} requestParams - Parameters from HTTP request URL; parameters will be passed into function as an Object (for all supported content types)
     * @returns {string | Object} HTTP response body; return string when request Content-Type is 'text/plain'; return Object when request Content-Type is 'application/json'
     * @since 2015.2
     */
    function doDelete(requestParams) {
    	return {success : true, message : "RESTlet endpoint DELETE method unavailable."}
    }
    
    function isEmpty(stValue, zeroIsEmpty) {
	    if (stValue == '0') {
	        /* If the value is zero, this means that the field is not empty. */
	        if (zeroIsEmpty) {
	            return true;
	        }
	        else {
	            return false;
	        }
	    }
	    else if ((stValue == '') || (stValue == null) || (stValue == undefined)) {
	        return true;
	    }
	}

    return {
        'get': doGet,
        put: doPut,
        post: doPost,
        'delete': doDelete
    };
    
});
