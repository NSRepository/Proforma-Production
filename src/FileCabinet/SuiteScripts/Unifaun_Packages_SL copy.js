/**
 * Module Description
 * 
 * Version    Date            Author           Remarks
 * 1.00       19 Sep 2017     pekka.penttinen
 * 1.1		  28 Nov 2017	  pekka.penttinen Better error handling
 * 1.2        14 Mar 2018     pekka.penttinen Contact role as criteria
 * 1.3		  3 Jul 2019 	  pekka.penttinen Send stored shipment, no documents	
 * 1.4		  19 Sep 2019     pekka.penttinen Trimtex version, return shipment as separate message	
 * 1.5        18 Dec 2019     pekka.penttinen Sales order number to message 
 * 1.6        27 Jan 2020     pekka.penttinen Works with transfer order too 
 * 1.7        18 Feb 2020     pekka.penttinen Changes because of transfer order
 * 1.8        5 May 2020      pekka.penttinen Transfer order, address from custom fields
 * 1.9        14 May 2020     pekka.penttinen Transfer order, sender address from carrier
 * 2.0        20 May 2020     pekka.penttinen Documens for return shipment
 * 2.1        09 Sep 2020     pekka.penttinen Fixes regarding return shipment
 * 2.2        07 Jul 2021	  pekka.penttinen Customer altname and email, content default value
 * 2.3        8 Sep 2021      pekka.penttinen Email, phone and mobilephone from SO custbody_sta_nord_yourref
 * 2.4        21 Sep 2021     pekka.penttinen "orderNo": d_tranid, "senderReference": sonumber,
 * 2.5        27 Sep 2021     pekka.penttinen shipcompany instead of companyname
 * 2.6        21 Oct 2021     pekka.penttinen default package quantity 1
 * 2.7        23 Oct 2021     pekka.penttinen performance issue, get new packages during saving, not from search
 * 2.8        8  Nov 2021     pekka.penttinen check if empty response from nShift
 * 2.9        22 Nov 2021     pekka.penttinen both mobile and phone elements
 * 3.0        25 Nov 2021     pekka.penttinen rotate label
 * 3.1        19 May 2022     pekka.penttinen Sales order number as freetext1
 * 3.2        09 Sep 2022     pekka.penttinen possibility to create only return shipment
 * 3.3        12 Sep 2022	  pekka.penttinen d_country = d_country.toUpperCase();
 * 3.4        15 Nov 2022     pekka.penttinen returnPart
 * 3.5        24 Nov 2022     pekka.penttinen d_country fix
 * 3.6        08 Dec 2022     pekka.penttinen Sender phone number as mandatory
 * 3.7        30 Sep 2024     pekka.penttinen return shipment as default for web orders
 * 3.8        27 Jan 2025     pekka.penttinen location email address
  */

/**
 * @param {nlobjRequest} request Request object
 * @param {nlobjResponse} response Response object
 * @returns {Void} Any output is written via response object
 */
function suitelet(request, response){
	
	if (request.getMethod() == 'GET') {
		
		var tranid = (request.getParameter('custparam_tranid'));
		var ffrec = nlapiLoadRecord('itemfulfillment',tranid);
		
		var deliverymethod = ffrec.getFieldValue('custbody_sta_uf_deliverymethod');
		var deliverymethodtxt = ffrec.getFieldText('custbody_sta_uf_deliverymethod');
		
		var deliveryterm = ffrec.getFieldValue('custbody_sta_uf_deliveryterm');
		var deliverytermtxt = ffrec.getFieldText('custbody_sta_uf_deliveryterm');
		
		var sub = ffrec.getFieldValue('subsidiary');
		
		//Trimtex 2019-10-20, contact details
		var d_entity = ffrec.getFieldValue('entity');
		var d_contact = '';

		var etail_order_id = ffrec.getFieldValue('custbody_celigo_etail_order_id');
		nlapiLogExecution('debug', 'etail_order_id:'+etail_order_id);
		
		//Transfer order
		if(isEmpty(d_entity)){ 
			
			d_entity = ffrec.getFieldValue('custbody_sta_loan_ord_customer');
			
			if(!isEmpty(d_entity)){
				
				var cusrec = nlapiLoadRecord('customer',d_entity);
				
				if (isEmpty(deliverymethod)){
					deliverymethod = cusrec.getFieldValue('custentity_sta_uf_deliverymethod');
					deliverymethodtxt = cusrec.getFieldText('custentity_sta_uf_deliverymethod');
				}
				
				if (isEmpty(deliveryterm)){
					deliveryterm = cusrec.getFieldValue('custentity_sta_uf_deliveryterm');
					deliverytermtxt = cusrec.getFieldText('custentity_sta_uf_deliveryterm');
				}
			}
		}
		
		
		
		//nShift settings
		var returncols5 = new Array();
		returncols5[0]=new nlobjSearchColumn('custrecord_sta_uf_contact_category');
		
		var filters5 = new Array();
		filters5[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
		
		var searchresults5 = nlapiSearchRecord('customrecord_sta_uf_settings',null, filters5, returncols5);
		
		if (searchresults5){
			if(searchresults5.hasOwnProperty('length')){
			var searchresult5 = searchresults5[0];
            var category = searchresult5.getValue('custrecord_sta_uf_contact_category');
            //nlapiLogExecution('debug', '80: category:'+category);
 		}}
		
		if(isEmpty(category)){category='1';}
		
		if(!isEmpty(d_entity)){
			
			var d_createdfrom = ffrec.getFieldValue('createdfrom');
			var yourref=nlapiLookupField('salesorder', d_createdfrom, 'custbody_sta_nord_yourref');
			
			var returncols13 = new Array();
			returncols13[0]=new nlobjSearchColumn('phone');
			returncols13[1]=new nlobjSearchColumn('email');
			returncols13[2]=new nlobjSearchColumn('mobilephone');
			
			var filters13 = new Array();
			if(!isEmpty(yourref)){
				filters13[0] = new nlobjSearchFilter('internalidnumber', null,'equalto', yourref);
			}
			else {
				filters13[0] = new nlobjSearchFilter('company', null,'anyof', d_entity);

				if (category != null && category != ''){filters13[1] = new nlobjSearchFilter('category', null,'anyof', category);}
			}
			
			var searchresults13 = nlapiSearchRecord('contact',null, filters13, returncols13);
			
			if (searchresults13){
				if(searchresults13.hasOwnProperty('length')){
					var searchresult13 = searchresults13[0];
					var d_phone = searchresult13.getValue('phone');
					var d_email = searchresult13.getValue('email');
					var d_mobilephone = searchresult13.getValue('mobilephone');
			}}
			
			//07 Jul 2021
			if(isEmpty(d_email)){
				var d_email=nlapiLookupField('customer', d_entity, 'email');
			}
		}
		//
		
		
		var d_addrphone = ffrec.getFieldValue('shipphone');
		

		if (deliverymethod == '' || deliverymethod == null){
			var errorobj = [];
			
			errorobj.push({
				type : "Error",
				field : "",
				messageCode : "",
				message : "There is no delivery method defined.",
			    })
			
			var errors = JSON.stringify(errorobj);
			
			var Params = { 
					custscript_sta_uf_error : errors,
			};
			
			nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
			return;
		
		}

		var linecnt = ffrec.getLineItemCount('item');
		if (isNaN(linecnt)==false){
				
			var TotWeight=0;
			var weight=0;
			var lineweight=0;
			var loc='';
			
			var j=1;
			do {
	
				var qty=ffrec.getLineItemValue('item', 'quantity', j);
				var item=ffrec.getLineItemValue('item', 'item', j);
				var itemtype=ffrec.getLineItemValue('item', 'itemtype', j);
				var lineloc=ffrec.getLineItemValue('item', 'location', j);//2022-12-08
				if (!isEmpty(lineloc)){loc = lineloc;}//2022-12-08
				
				if (itemtype != 'Kit'){
					weight=nlapiLookupField('item', item, 'weight');
					lineweight=qty * weight;
					TotWeight = TotWeight + lineweight;
				}
				else{
					weight=0;
					lineweight=0;
				}
				j++;
			} while (j<=linecnt);
		}

		//2022-12-08 Sender phone number as mandatory
		var s_addrphone = '';
		var s_email = '';//2025-01-27

		if (!isEmpty(deliverymethod)){
			var dmrec=nlapiLoadRecord('customrecord_sta_uf_method',deliverymethod);
			var carrier = dmrec.getFieldValue('custrecord_sta_ufm_carrier');

			if (!isEmpty(carrier)){
				var carec=nlapiLoadRecord('customrecord_sta_uf_carriers',carrier);
				s_addrphone = carec.getFieldValue('custrecord_sta_ufca_phone');
			}
		}

		if (!isEmpty(loc) && isEmpty(s_addrphone)){
			var LocRec=nlapiLoadRecord('location',loc);
			s_addrphone = LocRec.getFieldValue('addrphone');
			s_email = LocRec.getFieldValue('custrecord_sta_location_email');//2025-01-27
		}
		
		if (isEmpty(s_addrphone)){
			var SubRec=nlapiLoadRecord('subsidiary',sub);
			s_addrphone = SubRec.getFieldValue('addrphone');
		}

		form = nlapiCreateForm('Add New Packages', false);
		form.addSubmitButton('Save');
		var send = form.addField('custpage_send', 'checkbox', 'Send message to nShift');
		send.setDefaultValue('T');

		var subsidiary = form.addField('custpage_subsidiary', 'integer', 'Subsidiary');
		subsidiary.setDefaultValue(sub);
		subsidiary.setDisplayType('hidden');

		var fulfillment = form.addField('custpage_fulfillment', 'text', 'Fulfillment');
		fulfillment.setDefaultValue(tranid);
		fulfillment.setDisplayType('hidden');
		
		var carrier = form.addField('custpage_carrier', 'text', 'Carrier');
		carrier.setDisplayType('hidden');
		
		var dttxt = form.addField('custpage_deliveryterm', 'text', 'Delivery term');
		dttxt.setDefaultValue(deliverytermtxt);
		dttxt.setDisplayType('disabled');
		
		var dmxt = form.addField('custpage_deliverymethod', 'text', 'Delivery method');
		dmxt.setDefaultValue(deliverymethodtxt);
		dmxt.setDisplayType('disabled');
		
		var email = form.addField('custpage_email', 'text', 'Email');
		email.setDisplaySize('50','');
		email.setLayoutType('startrow', 'startcol');
		if(!isEmpty(d_email)){email.setDefaultValue(d_email);}

		var phone = form.addField('custpage_phone', 'text', 'Phone');
		phone.setDisplaySize('50','');
		if(!isEmpty(d_addrphone)){phone.setDefaultValue(d_addrphone);}
		else if(!isEmpty(d_mobilephone)){phone.setDefaultValue(d_mobilephone);}
		else if(!isEmpty(d_phone)){phone.setDefaultValue(d_phone);}

		//2022-12-08
		var sphone = form.addField('custpage_sphone', 'text', 'Sender phone');
		sphone.setDisplaySize('50','');
		//2025-01-27 sphone.setMandatory(true);
		if(!isEmpty(s_addrphone)){sphone.setDefaultValue(s_addrphone);}

		var semail = form.addField('custpage_semail', 'text', 'Sender email');
		semail.setDisplaySize('50','');
		//semail.setMandatory(true);
		if(!isEmpty(s_email)){semail.setDefaultValue(s_email);}
		
		var onlyreturnshipment = form.addField('custpage_onlyreturnshipment', 'checkbox', 'Create only return shipment');//2022-09-09

		var returnshipment = form.addField('custpage_returnshipment', 'checkbox', 'Return shipment');
		returnshipment.setLayoutType('startrow', 'startcol');

		//2024-09-30
		if (!isEmpty(etail_order_id)){
			returnshipment.setDefaultValue('T');
		}
		
		var dtermidr = form.addField('custpage_deliverytermr', 'select', 'Delivery term for return');
		var dmethodidr = form.addField('custpage_deliverymethodr', 'select', 'Delivery method for return');
		var locr = form.addField('custpage_locationr', 'select', 'Return to location');
		
		if (deliverymethod != '' && deliverymethod != null){
			
			var returncols5 = new Array();
			returncols5[0]=new nlobjSearchColumn('internalid');
			returncols5[1]=new nlobjSearchColumn('name');
			
			var filters5 = new Array();
			filters5[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
			filters5[1] = new nlobjSearchFilter('custrecord_sta_ufm_subsidiary', null,'anyof', sub);
			
			var searchresults5 = nlapiSearchRecord('customrecord_sta_uf_method',null, filters5, returncols5);
			for ( var f = 0; searchresults5 != null && f < searchresults5.length; f++ ) 
			{
				var searchresult5 = searchresults5[f];
	            var dmid = searchresult5.getValue('internalid');
	            var dmname = searchresult5.getValue('name');
	            dmethodidr.addSelectOption(dmid,dmname);
	            //dmethodidr.setDefaultValue(deliverymethod);
			}
		}
		
		if (deliverymethod != '' && deliverymethod != null){
			
			var returncols1 = new Array();
			returncols1[0]=new nlobjSearchColumn('custrecord_sta_ufm_carrier');
			returncols1[1]=new nlobjSearchColumn('custrecord_sta_ufm_returnshipment');
			
			var filters1 = new Array();
			filters1[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
			filters1[1] = new nlobjSearchFilter('internalid', null,'is', deliverymethod);
			
			var searchresults1 = nlapiSearchRecord('customrecord_sta_uf_method',null, filters1, returncols1);
			if (searchresults1 != null){
				var searchresult1 = searchresults1[0];
	            var carrierid = searchresult1.getValue('custrecord_sta_ufm_carrier');
	            carrier.setDefaultValue(carrierid);
				
				var rs = searchresult1.getValue('custrecord_sta_ufm_returnshipment');

				if (rs === 'T'){//2024-09-30
					returnshipment.setDefaultValue(rs);
				}

			}
		}
		
		//nlapiLogExecution('debug','258: tranid:'+tranid,'carrierid:'+carrierid+', rs:'+rs+', deliveryterm:'+deliveryterm);
		
		if (deliveryterm != '' && deliveryterm != null){
			
			var returncols6 = new Array();
			returncols6[0]=new nlobjSearchColumn('internalid');
			returncols6[1]=new nlobjSearchColumn('name');
			
			var filters6 = new Array();
			filters6[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
			filters6[1] = new nlobjSearchFilter('custrecord_sta_ufds_subsidiary', null,'anyof', sub);
			
			var searchresults6 = nlapiSearchRecord('customrecord_sta_uf_deliveryterms',null, filters6, returncols6);
			for ( var g = 0; searchresults6 != null && g < searchresults6.length; g++ ) 
			{
				var searchresult6 = searchresults6[g];
	            var dtid = searchresult6.getValue('internalid');
	            var dtname = searchresult6.getValue('name');
	            dtermidr.addSelectOption(dtid,dtname);
	            //dtermidr.setDefaultValue(dmethodidr);
			}
		}
//		nlapiLogExecution('debug','280: tranid:'+tranid,'deliverymethod:'+deliverymethod);
		
		if (deliverymethod != '' && deliverymethod != null){
			
			var returncols7 = new Array();
			returncols7[0]=new nlobjSearchColumn('internalid');
			returncols7[1]=new nlobjSearchColumn('name');
			
			var filters7 = new Array();
			filters7[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
			filters7[1] = new nlobjSearchFilter('subsidiary', null,'anyof', sub);
			
			var searchresults7 = nlapiSearchRecord('location',null, filters7, returncols7);
			for ( var g = 0; searchresults7 != null && g < searchresults7.length; g++ ) 
			{
				var searchresult7 = searchresults7[g];
	            var locid = searchresult7.getValue('internalid');
	            var locname = searchresult7.getValue('name');
	            locr.addSelectOption(locid,locname);
	            //locr.setDefaultValue(xxx);
			}
		}
		
		//defaults for return
		if (deliverymethod != '' && deliverymethod != null && deliveryterm != '' && deliveryterm != null){
			
			var returncols8 = new Array();
			returncols8[0]=new nlobjSearchColumn('custrecord_sta_ufr_dtr');
			returncols8[1]=new nlobjSearchColumn('custrecord_sta_ufr_dmr');
			returncols8[2]=new nlobjSearchColumn('custrecord_sta_ufr_loc');
			
			var filters8 = new Array();
			filters8[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
			filters8[1] = new nlobjSearchFilter('custrecord_sta_ufr_sub', null,'anyof', sub);
			filters8[2] = new nlobjSearchFilter('custrecord_sta_ufr_dt', null,'anyof', deliveryterm);
			filters8[3] = new nlobjSearchFilter('custrecord_sta_ufr_dm', null,'anyof', deliverymethod);
			
			
			var searchresults8 = nlapiSearchRecord('customrecord_sta_uf_returnshp_settings',null, filters8, returncols8);
			
			if (searchresults8){
			if(searchresults8.hasOwnProperty('length')){
				var dtr = searchresults8[0].getValue('custrecord_sta_ufr_dtr');
				var dmr = searchresults8[0].getValue('custrecord_sta_ufr_dmr');
				var locationr = searchresults8[0].getValue('custrecord_sta_ufr_loc');
				
		//		nlapiLogExecution('debug','326: dtr:'+dtr+', dmr:'+dmr+', locationr:'+locationr);
				
				dmethodidr.setDefaultValue(dmr);
				dtermidr.setDefaultValue(dtr);
				locr.setDefaultValue(locationr);
				
			}}
			
		}
		
		
		
		list = form.addSubList('custpage_sublist', 'inlineeditor', 'Enter packages');

		var pkgcode =list.addField('pkgcode', 'select', 'Packaging type');
		pkgcode.setMandatory(true);
		
		var returncols2 = new Array();
		returncols2[0]=new nlobjSearchColumn('internalid');
		returncols2[1]=new nlobjSearchColumn('name');
		
		var filters2 = new Array();
		filters2[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
		filters2[1] = new nlobjSearchFilter('custrecord_sta_ufpc_carrier', null,'is', carrierid);
		
		var searchresults2 = nlapiSearchRecord('customrecord_sta_uf_packagecodes',null, filters2, returncols2);
		for ( var a = 0; searchresults2 != null && a < searchresults2.length; a++ ) 
		{
			var searchresult2 = searchresults2[a];
            var codetext = searchresult2.getValue('name');
            var codeid = searchresult2.getValue('internalid');
            pkgcode.addSelectOption(codeid,codetext);
		}

		var qty =list.addField('qty', 'float', 'Quantity');
		qty.setMandatory(true);
		qty.setDefaultValue('1');
		
		var grossweight =list.addField('grossweight', 'float', 'Total packaging weight');
		grossweight.setDefaultValue(TotWeight);
		
		var volume =list.addField('volume', 'float', 'Volume');
		
		var content =list.addField('content', 'text', 'Content');
		content.setDefaultValue('Sportswear');
		
		var container =list.addField('container', 'select', 'ADR content');
		
		var returncols3 = new Array();
		returncols3[0]=new nlobjSearchColumn('internalid');
		returncols3[1]=new nlobjSearchColumn('name');
		
		var filters3 = new Array();
		filters3[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
		
		var searchresults3 = nlapiSearchRecord('customrecord_sta_uf_adrcontents',null, filters3, returncols3);
		for ( var b = 0; searchresults3 != null && b < searchresults3.length; b++ ) 
		{
			var searchresult3 = searchresults3[b];
            var codetext2 = searchresult3.getValue('name');
            var codeid2 = searchresult3.getValue('internalid');
            container.addSelectOption(codeid2,codetext2);
		}
		container.addSelectOption('','');
		container.setDefaultValue('');
		
		var sent =list.addField('sent', 'checkbox', 'Sent');
		sent.setDisplayType('hidden');
		
		var filters4 = new Array();
		filters4[0] = new nlobjSearchFilter('custrecord_sta_ufp_fulfillmentid', null,'is', tranid);
		filters4[1] = new nlobjSearchFilter('custrecord_sta_ufp_sent', null,'is', 'T');
       	filters4[2] = new nlobjSearchFilter('isinactive', null, 'is', 'F');
		
		var searchresults4 = nlapiSearchRecord('customrecord_sta_uf_package',null, filters4, null);
		
		if (searchresults4){
			if(searchresults4.hasOwnProperty('length')){
				if (searchresults4.length > 0){
					send.setDefaultValue('F');
		}}}
		
		form.setScript('customscript_sta_uf_field_changed_cs');
		
		response.writePage(form);
		
	} 
	else {  // POST
	
		var login = nlapiGetUser();
		var errorobj = [];
		
		//nShift settings
		var returncols5 = new Array();
		returncols5[0]=new nlobjSearchColumn('custrecord_sta_ufs_userid');
		returncols5[1]=new nlobjSearchColumn('custrecord_sta_ufs_secret');
		returncols5[2]=new nlobjSearchColumn('custrecord_sta_ufs_folder');
		returncols5[3]=new nlobjSearchColumn('custrecord_sta_uf_target1Media');
		returncols5[4]=new nlobjSearchColumn('custrecord_sta_uf_target1XOffset');
		returncols5[5]=new nlobjSearchColumn('custrecord_sta_uf_target1YOffset');
		returncols5[6]=new nlobjSearchColumn('custrecord_sta_uf_target2Media');
		returncols5[7]=new nlobjSearchColumn('custrecord_sta_uf_target2XOffset');
		returncols5[8]=new nlobjSearchColumn('custrecord_sta_uf_target2YOffset');
		returncols5[9]=new nlobjSearchColumn('custrecord_sta_uf_target3Media');
		returncols5[10]=new nlobjSearchColumn('custrecord_sta_uf_target3XOffset');
		returncols5[11]=new nlobjSearchColumn('custrecord_sta_uf_target3YOffset');
		returncols5[12]=new nlobjSearchColumn('custrecord_sta_uf_target4Media');
		returncols5[13]=new nlobjSearchColumn('custrecord_sta_uf_target4YOffset');
		returncols5[14]=new nlobjSearchColumn('custrecord_sta_uf_target4XOffset');
		returncols5[15]=new nlobjSearchColumn('custrecord_sta_uf_contact_category');
		returncols5[16]=new nlobjSearchColumn('custrecord_sta_uf_storedshipments');
		
		var filters5 = new Array();
		filters5[0] = new nlobjSearchFilter('isinactive', null,'is', 'F');
		
		var searchresults5 = nlapiSearchRecord('customrecord_sta_uf_settings',null, filters5, returncols5);
		
		if (searchresults5){
			if(searchresults5.hasOwnProperty('length')){
			var searchresult5 = searchresults5[0];
            var userid = searchresult5.getValue('custrecord_sta_ufs_userid');
            var secret = searchresult5.getValue('custrecord_sta_ufs_secret');
            var folder = searchresult5.getValue('custrecord_sta_ufs_folder');
            var p1  = searchresult5.getValue('custrecord_sta_uf_target1Media');
            var p1x = searchresult5.getValue('custrecord_sta_uf_target1XOffset');
            var p1y = searchresult5.getValue('custrecord_sta_uf_target1YOffset');
            var p2 = searchresult5.getValue('custrecord_sta_uf_target2Media');
            var p2x = searchresult5.getValue('custrecord_sta_uf_target2XOffset');
            var p2y = searchresult5.getValue('custrecord_sta_uf_target2YOffset');
            var p3 = searchresult5.getValue('custrecord_sta_uf_target3Media');
            var p3x = searchresult5.getValue('custrecord_sta_uf_target3XOffset');
            var p3y = searchresult5.getValue('custrecord_sta_uf_target3YOffset');
            var p4 = searchresult5.getValue('custrecord_sta_uf_target4Media');
            var p4x = searchresult5.getValue('custrecord_sta_uf_target4YOffset');
            var p4y = searchresult5.getValue('custrecord_sta_uf_target4XOffset');
            var category = searchresult5.getValue('custrecord_sta_uf_contact_category');
			var storedshipments = searchresult5.getValue('custrecord_sta_uf_storedshipments');
            
            //nlapiLogExecution('debug', 'category:'+category);

            var p1value = nlapiLookupField('customrecord_sta_uf_printers', p1, 'custrecord_sta_ufpr_type');
            if (p2 != ''){var p2value = nlapiLookupField('customrecord_sta_uf_printers', p2, 'custrecord_sta_ufpr_type');} else {p2value = null}
            if (p3 != ''){var p3value = nlapiLookupField('customrecord_sta_uf_printers', p3, 'custrecord_sta_ufpr_type');} else {p3value = null}
            if (p4 != ''){var p4value = nlapiLookupField('customrecord_sta_uf_printers', p4, 'custrecord_sta_ufpr_type');} else {p4value = null}
			
			if (storedshipments==null) {storedshipments='F';}
		}}
		
		if (userid == '' || userid == null || secret == '' || secret == null || folder == '' || folder == null){
			
			errorobj.push({
				type : "Error",
				field : "",
				messageCode : "",
				message : "Please check nShift settings. There is no user/pw or folder defined.",
			    })
			
			var errors = JSON.stringify(errorobj);
			
			var Params = { 
					custscript_sta_uf_error : errors,
			};
			
			nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
			return;
			
		}
		
		var fulfillment = request.getParameter('custpage_fulfillment');
		var carrier = request.getParameter('custpage_carrier');
		var send = request.getParameter('custpage_send');
		var sub = request.getParameter('custpage_subsidiary');
		var returnshipment = request.getParameter('custpage_returnshipment');
		var onlyreturnshipment = request.getParameter('custpage_onlyreturnshipment');
		
		//Trimtex 2019-10-20
		var email = request.getParameter('custpage_email');
		var phone = request.getParameter('custpage_phone');

		//Trimtex 2022-12-08
		var s_addrphone = request.getParameter('custpage_sphone');

		//Trimtex 2025-01-27
		var s_email = request.getParameter('custpage_semail');

		var createreturnshp = 'F';
		if (returnshipment==null) {returnshipment='false';}
		var locr='';
		
		//2022-09-09
		if (isEmpty(onlyreturnshipment)) {onlyreturnshipment='F';}
		if (onlyreturnshipment=='T') {
			returnshipment='T';
		}
		nlapiLogExecution('debug','526: onlyreturnshipment:'+onlyreturnshipment+', returnshipment:'+returnshipment);
		
		if (returnshipment=='T') {
			//returnshipment='true';
			returnshipment='false'; //Trimtex version
			
			createreturnshp = 'T';
			var dtermidr = request.getParameter('custpage_deliverytermr');
			var dmethodidr = request.getParameter('custpage_deliverymethodr');
			locr = request.getParameter('custpage_locationr');
			
	//		nlapiLogExecution('debug', 'returnshipment:'+returnshipment+', dmethodidr:'+dmethodidr);
		}
		
		//nlapiLogExecution('debug', '520: returnshipment:'+returnshipment+', createreturnshp:'+createreturnshp);
		var pkgobj = [];
		
		var linecount = request.getLineItemCount('custpage_sublist');
		nlapiLogExecution('debug', '527: linecount:'+linecount);
		
		for (y = 1; y <= request.getLineItemCount('custpage_sublist'); y++) {
			
			var pkgcode = request.getLineItemValue('custpage_sublist', 'pkgcode', y);
			var qty = request.getLineItemValue('custpage_sublist', 'qty', y);
			var grossweight = request.getLineItemValue('custpage_sublist', 'grossweight', y);
			var volume = request.getLineItemValue('custpage_sublist', 'volume', y);
			var content = request.getLineItemValue('custpage_sublist', 'content', y);
			var container = request.getLineItemValue('custpage_sublist', 'container', y);
			
			var PkgRec = nlapiCreateRecord('customrecord_sta_uf_package');
			PkgRec.setFieldValue( 'custrecord_sta_ufp_qty', qty);
			PkgRec.setFieldValue( 'custrecord_sta_ufp_grossweight', grossweight);
			PkgRec.setFieldValue( 'custrecord_sta_ufp_volume', volume);
			PkgRec.setFieldValue( 'custrecord_sta_ufp_packagecode', pkgcode);
			PkgRec.setFieldValue( 'custrecord_sta_ufp_contents', content);
			
			PkgRec.setFieldValue( 'custrecord_sta_ufp_fulfillmentid', fulfillment);
			PkgRec.setFieldValue( 'custrecord_sta_ufp_carrier', carrier);
			//PkgRec.setFieldValue( 'custrecord_sta_ufp_deliveryterm', deliverytermid);
			//PkgRec.setFieldValue( 'custrecord_sta_ufp_deliverymethod', deliverymethodid);
			//PkgRec.setFieldValue( 'custrecord_sta_ufp_agreement', agreement);
			
			var pkgcode_txt=nlapiLookupField('customrecord_sta_uf_packagecodes', pkgcode, 'custrecord_sta_ufpc_code');
			
			if (!isEmpty(container)){
				var returncols6 = new Array();
				returncols6[0]=new nlobjSearchColumn('custrecord_sta_ufc_dnguncode');
				returncols6[1]=new nlobjSearchColumn('custrecord_sta_ufc_dngpkcode');
				returncols6[2]=new nlobjSearchColumn('custrecord_sta_ufc_dngadrclass');
				
				var filters6 = new Array();
				filters6[0] = new nlobjSearchFilter('internalid', null,'is', container);
				
				var searchresults6 = nlapiSearchRecord('customrecord_sta_uf_adrcontents',null, filters6, returncols6);
				for ( var b = 0; searchresults6 != null && b < searchresults6.length; b++ ) 
				{
					var searchresult6 = searchresults6[b];
		            var dnguncode = searchresult6.getValue('custrecord_sta_ufc_dnguncode');
		            var dngpkcode = searchresult6.getValue('custrecord_sta_ufc_dngpkcode');
		            var dngadrclass = searchresult6.getValue('custrecord_sta_ufc_dngadrclass');
		            
		            PkgRec.setFieldValue( 'custrecord_sta_ufp_container', container);
		            PkgRec.setFieldValue( 'custrecord_sta_ufp_dnguncode', dnguncode);
					PkgRec.setFieldValue( 'custrecord_sta_ufp_dngpkcode', dngpkcode);
					PkgRec.setFieldValue( 'custrecord_sta_ufp_dngadrclass', dngadrclass);
					
					pkgobj.push({
						valuePerParcel : true,
						copies : qty,
						packageCode : pkgcode_txt,
						weight : grossweight,
						volume : volume,
						contents : content,
						//marking : pkgid //tulostuu rahtikirjaan
						dangerousGoods: {
							unCode : dnguncode,
							packageCode : dngpkcode,
							adrClass : dngadrclass
						}
					});
				}
			}
			else {
				
				pkgobj.push({
					valuePerParcel : true,
					copies : qty,
					packageCode : pkgcode_txt,
					weight : grossweight,
					volume : volume,
					contents : content,
					//marking : pkgid //tulostuu rahtikirjaan
				});
			}
			
			//newid=nlapiSubmitRecord(PkgRec,true);
			var newid=nlapiSubmitRecord(PkgRec,false, true);
		}
		
		if (send == 'T'){

			var recid = fulfillment;
			var s_name=nlapiLookupField('subsidiary', sub, 'namenohierarchy');
			//nlapiLogExecution('debug', 's_name:'+s_name);
			var s_conditiontxt=nlapiLookupField('subsidiary', sub, 'custrecord_sta_uf_waybillcondition');
			//nlapiLogExecution('debug', 's_conditiontxt:'+s_conditiontxt);
			var s_wbfreetxt=nlapiLookupField('subsidiary', sub, 'custrecord_sta_uf_freetext1');
			
			//nlapiLogExecution('debug', '584: recid:'+recid);
			
			var IFrec=nlapiLoadRecord('itemfulfillment',recid);
			var dm = IFrec.getFieldValue('custbody_sta_uf_deliverymethod');
			var dt = IFrec.getFieldValue('custbody_sta_uf_deliveryterm');
			var d_entity = IFrec.getFieldValue('entity');
			
			//var d_addrphone = IFrec.getFieldValue('shipphone');
			var d_createdfrom = IFrec.getFieldValue('createdfrom');
			//nlapiLogExecution('debug', '595:'+d_entity)
			
			if(!isEmpty(d_entity)){
				var d_name = IFrec.getFieldValue('shipcompany');
				//nlapiLogExecution('debug', '601 addressee:'+addressee)
				var d_addr1 = IFrec.getFieldValue('shipaddr1');
				var d_addr2 = IFrec.getFieldValue('shipaddr2');
				var d_zip = IFrec.getFieldValue('shipzip');
				var d_city = IFrec.getFieldValue('shipcity');
				var d_country = IFrec.getFieldValue('shipcountry');
				if(!isEmpty(d_country)){
					d_country = d_country.toUpperCase();
				}
				
				if(isEmpty(d_name)){
					var d_name=nlapiLookupField('customer', d_entity, 'companyname');
				}
				
				if(isEmpty(d_name)){
					var d_name=nlapiLookupField('customer', d_entity, 'altname');
				}
			}
			else {//Transfer order
				
				var TOrec=nlapiLoadRecord('transferorder',d_createdfrom);
				var d_name = TOrec.getFieldValue('custbody_sta_uf_shipaddressee');
				var d_addr1 = TOrec.getFieldValue('custbody_sta_uf_shipaddress1');
				var d_addr2 = TOrec.getFieldValue('custbody_sta_uf_shipaddress2');
				var d_zip = TOrec.getFieldValue('custbody_sta_uf_shipzip');
				var d_city = TOrec.getFieldValue('custbody_sta_uf_shipcity');
				var d_country = TOrec.getFieldValue('custbody_sta_uf_shipcountrycode');
				if(!isEmpty(d_country)){
					d_country = d_country.toUpperCase();
				}
				var sonumber = TOrec.getFieldValue('tranid');
				
				d_entity = IFrec.getFieldValue('custbody_sta_loan_ord_customer');
				
				if(!isEmpty(d_entity)){
					var cusrec = nlapiLoadRecord('customer',d_entity);
					
					if (isEmpty(dm)){
						dm = cusrec.getFieldValue('custentity_sta_uf_deliverymethod');
					}
					
					if (isEmpty(dt)){
						dt = cusrec.getFieldValue('custentity_sta_uf_deliveryterm');
					}
				}
			}
			
			var d_tranid = IFrec.getFieldValue('tranid');
			
			var freeText = IFrec.getFieldValue('custbody_sta_uf_deliveryinstructions');
			var transactionnumber=IFrec.getFieldValue('transactionnumber');
			var goodsdescription=IFrec.getFieldValue('custbody_sta_uf_goodsdescription');
			if (goodsdescription == null){goodsdescription='';}
			//nlapiLogExecution('debug', '644:'+transactionnumber)
			if (freeText != null && freeText != ''){
				//2022-05-19 
				//var Freetext1 = freeText.substring(0,29);
				//var Freetext2 = freeText.substring(30,59);
				//var Freetext3 = freeText.substring(60,89);
				//var Freetext4 = freeText.substring(90,119);
				var Freetext2 = freeText.substring(0,29);
				var Freetext3 = freeText.substring(30,59);
				var Freetext4 = freeText.substring(60,89);
			}
			
			//2022-05-19 if (Freetext1 == null){Freetext1='';}
			if (Freetext2 == null){Freetext2='';}
			if (Freetext3 == null){Freetext3='';}
			if (Freetext4 == null){Freetext4='';}
			
			if (s_wbfreetxt != null && s_wbfreetxt != ''){
				var s_wbfreetxt1 = s_wbfreetxt.substring(0,29);
				var s_wbfreetxt2 = s_wbfreetxt.substring(30,59);
				var s_wbfreetxt3 = s_wbfreetxt.substring(60,89);
				var s_wbfreetxt4 = s_wbfreetxt.substring(90,119);
				var s_wbfreetxt5 = s_wbfreetxt.substring(120,149);
			}
			if (s_wbfreetxt1 == null){s_wbfreetxt1='';}
			if (s_wbfreetxt2 == null){s_wbfreetxt2='';}
			if (s_wbfreetxt3 == null){s_wbfreetxt3='';}
			if (s_wbfreetxt4 == null){s_wbfreetxt4='';}
			if (s_wbfreetxt5 == null){s_wbfreetxt5='';}
			
			//nlapiLogExecution('debug','670 dm:'+dm+', dt:'+dt+', Freetext1:'+Freetext1+', Freetext2:'+Freetext2);
			
			//location
			var loc='';
			var linecnt = IFrec.getLineItemCount('item');	
			
			if (isNaN(linecnt)==false){
				var j=1;
				do {

					var lineloc=IFrec.getLineItemValue('item', 'location', j);
					if (lineloc != ''){loc = lineloc;}
					
					j++;
				} while (j<=linecnt);
				//nlapiLogExecution('debug','685: dm:'+dm+', dt:'+dt+', loc:'+loc+', sub:'+sub);
			}	
			
			//check if location has it's own address
			var s_addr1 = '';
			
			if (!isEmpty(loc)){
				var LocRec=nlapiLoadRecord('location',loc);
				var s_addr1 = LocRec.getFieldValue('addr1');
				var s_addr2 = LocRec.getFieldValue('addr2');
				var s_zip = LocRec.getFieldValue('zip');
				var s_city = LocRec.getFieldValue('city');
				var s_country = LocRec.getFieldValue('country');
				//2022-12-08 var s_addrphone = LocRec.getFieldValue('addrphone');
				var s_contact = LocRec.getFieldValue('custrecord_sta_uf_loc_contact');
				var s_quickid = LocRec.getFieldValue('custrecord_sta_uf_loc_quickid');
				//nlapiLogExecution('debug','701: loc:'+loc+', s_addr1:'+s_addr1);
			}
			
			if (s_addr1 == ''){
				var SubRec=nlapiLoadRecord('subsidiary',sub);
				var s_addr1 = SubRec.getFieldValue('addr1');
				var s_addr2 = SubRec.getFieldValue('addr2');
				var s_zip = SubRec.getFieldValue('zip');
				var s_city = SubRec.getFieldValue('city');
				var s_country = SubRec.getFieldValue('country');
				//2022-12-08 var s_addrphone = SubRec.getFieldValue('addrphone');
				var s_contact = SubRec.getFieldValue('custrecord_sta_uf_contact');
				var s_quickid = SubRec.getFieldValue('custrecord_sta_uf_quickid');
			}
			//nlapiLogExecution('debug','718: sub:'+sub+', s_addr1:'+s_addr1);
			var r_addr1 = '';
			if (createreturnshp == 'T'){
				if (locr != ''){
					var LocRec2=nlapiLoadRecord('location',locr);
					var r_addr1 = LocRec2.getFieldValue('addr1');
					var r_addr2 = LocRec2.getFieldValue('addr2');
					var r_zip = LocRec2.getFieldValue('zip');
					var r_city = LocRec2.getFieldValue('city');
					var r_country = LocRec2.getFieldValue('country');
					var r_addrphone = LocRec2.getFieldValue('addrphone');
					var r_contact = LocRec2.getFieldValue('custrecord_sta_uf_loc_contact');
				}
			}
			
			//nlapiLogExecution('debug','733: locr:'+locr+', r_addr1:'+r_addr1);
			
			if (s_addr1==null) {s_addr1='';}
			if (s_addr2==null) {s_addr2='';}
			if (s_zip==null) {s_zip='';}
			if (s_city==null) {s_city='';}
			if (s_country==null) {s_country='';}
			//if (s_addrphone==null) {s_addrphone='';}
			if (s_contact==null) {s_contact='';}
			if (s_quickid==null) {s_quickid='';}
			if (d_addr1==null) {d_addr1='';}
			if (d_addr2==null) {d_addr2='';}
			if (d_zip==null) {d_zip='';}
			if (d_city==null) {d_city='';}
			if (d_country==null) {d_country='';}
			//if (d_addrphone==null) {d_addrphone='';}
			//if (d_contact==null) {d_contact='';}
			if (isEmpty(email)) {email='';}
			if (isEmpty(phone)) {phone='';}
			
			//delivery method data
			var dmrec=nlapiLoadRecord('customrecord_sta_uf_method',dm);
			var carrier = dmrec.getFieldValue('custrecord_sta_ufm_carrier');
			var agrno = dmrec.getFieldValue('custrecord_sta_ufm_agreementno');
			var serv = dmrec.getFieldValue('custrecord_sta_ufm_srvid');
			var addon = dmrec.getFieldValue('custrecord_sta_ufm_adnid');
			var issueno = dmrec.getFieldValue('custrecord_sta_ufm_custnoissuercode');
			var customsdeclaration = dmrec.getFieldValue('custrecord_sta_ufm_customsdeclaration');
			var ediaddress = dmrec.getFieldValue('custrecord_sta_ufm_ediaddress');
			
			if (carrier==null) {carrier='';}
			if (agrno==null) {agrno='';}
			if (serv==null) {serv='';}
			if (addon==null) {addon='';}
			if (issueno==null) {issueno='';}
			if (customsdeclaration==null) {customsdeclaration='';}
			if (ediaddress==null) {ediaddress='';}
			
			//if (carrier == ''){
			if (carrier == '' && onlyreturnshipment=='F'){
				
				errorobj.push({
					type : "Error",
					field : "carrier",
					messageCode : "",
					message : "There is no carrier defined.",
				    })
				
				var errors = JSON.stringify(errorobj);
				
				var Params = { 
						custscript_sta_uf_error : errors,
				};
				
				nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
				return;
			}
			
			//if (agrno == ''){
			if (agrno == '' && onlyreturnshipment=='F'){
				
				errorobj.push({
					type : "Error",
					field : "carrier",
					messageCode : "",
					message : "There is no carrier agreement code/customer number defined.",
				    })
				
				var errors = JSON.stringify(errorobj);
				
				var Params = { 
						custscript_sta_uf_error : errors,
				};
				
				nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
				return;
			}
			
			//if (serv == ''){
			if (serv == '' && onlyreturnshipment=='F'){
				
				errorobj.push({
					type : "Error",
					field : "carrier",
					messageCode : "",
					message : "There is no carrier service code defined.",
				    })
				
				var errors = JSON.stringify(errorobj);
				
				var Params = { 
						custscript_sta_uf_error : errors,
				};
				
				nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
				return;
			}
			
			var srvaddobj = [];
			
			//carrier data
			var carec=nlapiLoadRecord('customrecord_sta_uf_carriers',carrier);
			var cacode = carec.getFieldValue('custrecord_sta_ufca_code');
			
			var ca_addr1 = carec.getFieldValue('custrecord_sta_ufca_address1');
			if (ca_addr1==null) {ca_addr1='';}
			
			//2022-11-15 Return address in separate fields
			if (ca_addr1 != ''){
				s_addr1 = ca_addr1;
				var s_addr2 = carec.getFieldValue('custrecord_sta_ufca_address2');
				var s_zip = carec.getFieldValue('custrecord_sta_ufca_zip');
				var s_city = carec.getFieldValue('custrecord_sta_ufca_city');
				var s_country = carec.getFieldValue('custrecord_sta_ufca_country');
				//2022-12-08 var s_addrphone = carec.getFieldValue('custrecord_sta_ufca_phone');
				var s_contact = carec.getFieldValue('custrecord_sta_ufca_contact');
				var s_quickid = '';
				
				if (isEmpty(s_addr2)) {s_addr2='';}
				if (isEmpty(s_zip)) {s_zip='';}
				if (isEmpty(s_city)) {s_city='';}
				if (isEmpty(s_country)) {s_country='';}
				//2022-12-08 if (isEmpty(s_addrphone)) {s_addrphone='';}
				if (isEmpty(s_contact)) {s_contact='';}
	
				
				if (!isEmpty(carec.getFieldValue('custrecord_sta_ufcar_address1'))) {
					var cr_addr1 = carec.getFieldValue('custrecord_sta_ufcar_address1');
					var cr_addr2 = carec.getFieldValue('custrecord_sta_ufcar_address2');
					var cr_zip = carec.getFieldValue('custrecord_sta_ufcar_zip');
					var cr_city = carec.getFieldValue('custrecord_sta_ufcar_city');
					var cr_country = carec.getFieldValue('custrecord_sta_ufcar_country');
					var cr_addrphone = carec.getFieldValue('custrecord_sta_ufcar_phone');
					var cr_contact = carec.getFieldValue('custrecord_sta_ufcar_contact');
					
					if (isEmpty(cr_addr2)) {cr_addr2='';}
					if (isEmpty(cr_zip)) {cr_zip='';}
					if (isEmpty(cr_city)) {cr_city='';}
					if (isEmpty(cr_country)) {cr_country='';}
					if (isEmpty(cr_addrphone)) {cr_addrphone='';}
					if (isEmpty(cr_contact)) {cr_contact='';}
				}
				else {
					var cr_addr1 = s_addr1;
					var cr_addr2 = s_addr2;
					var cr_zip = s_zip;
					var cr_city = s_city;
					var cr_country = s_country;
					var cr_addrphone = s_addrphone;
					var cr_contact = s_contact;
				}				
																 
			}
			else {
				var cr_addr1 = s_addr1;
				var cr_addr2 = s_addr2;
				var cr_zip = s_zip;
				var cr_city = s_city;
				var cr_country = s_country;
				var cr_addrphone = s_addrphone;
				var cr_contact = s_contact;	
			}
			//nlapiLogExecution('debug','833: ca_addr1:'+ca_addr1+', s_addr1:'+s_addr1);
			nlapiLogExecution('debug','951: carrier:'+carrier,'s_addr1:'+s_addr1+', cr_addr1:'+cr_addr1);				
			
			
			if (cacode==null) {cacode='';}
			var servcode=nlapiLookupField('customrecord_sta_uf_servicecodes', serv, 'name');

			//check if there are dangerous goods used. If not, remove addon
			if ( addon == 'DNG'){
				
				var dngexists = '';
				
				var returncols12 = new Array();
				returncols12[0]=new nlobjSearchColumn('custrecord_sta_ufp_dnguncode', null, 'max');
				
				var filters12 = new Array();
				filters12[0] = new nlobjSearchFilter('custrecord_sta_ufp_fulfillmentid', null,'is',recid);
				
				var searchresults12 = nlapiSearchRecord('customrecord_sta_uf_package',null, filters12, returncols12);
				
				if (searchresults12){
				if(searchresults12.hasOwnProperty('length')){
					var dngexists = searchresults12[0].getValue('custrecord_sta_ufp_dnguncode',null,'max');
					//nlapiLogExecution('debug', 'dngexists:'+dngexists)
				}}//end searchresults12
				
				if (dngexists == ''){
					//nlapiLogExecution('debug', 'dngexists:'+dngexists)
					addon = '';
				}
			}
			
			if (addon != ''){
				srvaddobj.push({
					id : addon
				    });
			}
			
			
			//delivery term data
			var dtrec=nlapiLoadRecord('customrecord_sta_uf_deliveryterms',dt);
			var recpays = dtrec.getFieldValue('custrecord_sta_ufds_rpay');
			if (recpays==null) {recpays='';}
			
			//nlapiLogExecution('debug', 'recpays', recpays)
			
			//delivery method data, return shipment starts
			if (createreturnshp == 'T'){
			
				var dmrec2=nlapiLoadRecord('customrecord_sta_uf_method',dmethodidr);
				var carrier2r = dmrec2.getFieldValue('custrecord_sta_ufm_carrier');
				var agrno2 = dmrec2.getFieldValue('custrecord_sta_ufm_agreementno');
				var serv2 = dmrec2.getFieldValue('custrecord_sta_ufm_srvid');
				var addon2 = dmrec2.getFieldValue('custrecord_sta_ufm_adnid');
				var issueno2 = dmrec2.getFieldValue('custrecord_sta_ufm_custnoissuercode');
				var customsdeclaration2 = dmrec2.getFieldValue('custrecord_sta_ufm_customsdeclaration');
				var ediaddress2 = dmrec2.getFieldValue('custrecord_sta_ufm_ediaddress');
				
				if (carrier2r==null) {carrier2r='';}
				if (agrno2==null) {agrno2='';}
				if (serv2==null) {serv2='';}
				if (addon2==null) {addon2='';}
				if (issueno2==null) {issueno2='';}
				if (customsdeclaration2==null) {customsdeclaration2='';}
				if (ediaddress2==null) {ediaddress='';}
				
				nlapiLogExecution('debug', '972: carrier2r:'+carrier2r)
				
				if (carrier2r == ''){
					
					errorobj.push({
						type : "Error",
						field : "carrier",
						messageCode : "",
						message : "There is no carrier defined for return shipment.",
					    })
					
					var errors = JSON.stringify(errorobj);
					
					var Params = { 
							custscript_sta_uf_error : errors,
					};
					
					nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
					return;
				}
				
				if (agrno2 == ''){
					
					errorobj.push({
						type : "Error",
						field : "carrier",
						messageCode : "",
						message : "There is no carrier agreement code/customer number defined for return shipment.",
					    })
					
					var errors = JSON.stringify(errorobj);
					
					var Params = { 
							custscript_sta_uf_error : errors,
					};
					
					nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
					return;
				}
				
				if (serv2 == ''){
					
					errorobj.push({
						type : "Error",
						field : "carrier",
						messageCode : "",
						message : "There is no carrier service code defined for return shipment.",
					    })
					
					var errors = JSON.stringify(errorobj);
					
					var Params = { 
							custscript_sta_uf_error : errors,
					};
					
					nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
					return;
				}
				
				var srvaddobj2 = [];
				
				//carrier data
				var carec2=nlapiLoadRecord('customrecord_sta_uf_carriers',carrier2r);
				var cacode2 = carec2.getFieldValue('custrecord_sta_ufca_code');
				
				if (cacode2==null){cacode2='';}
				
				
				//this is taken from location
				/*var ca2_addr1 = carec2.getFieldValue('custrecord_sta_ufca_address1');
				if (ca2_addr1 != ''){
					r_addr1 = ca2_addr1;
					var r_addr2 = carec2.getFieldValue('custrecord_sta_ufca_address2');
					var r_zip = carec2.getFieldValue('custrecord_sta_ufca_zip');
					var r_city = carec2.getFieldValue('custrecord_sta_ufca_city');
					var r_country = carec2.getFieldValue('custrecord_sta_ufca_country');
					var r_addrphone = carec2.getFieldValue('custrecord_sta_ufca_phone');
					var r_contact = carec2.getFieldValue('custrecord_sta_ufca_contact');
					
					if (r_addr2==null) {r_addr2='';}
					if (r_zip==null) {r_zip='';}
					if (r_city==null) {r_city='';}
					if (r_country==null) {r_country='';}
					if (r_addrphone==null) {r_addrphone='';}
					if (r_contact==null) {r_contact='';}
				}*/
				
				var servcode2=nlapiLookupField('customrecord_sta_uf_servicecodes', serv2, 'name');
				
				//nlapiLogExecution('debug', 'carrier2r:'+carrier2r+', cacode2:'+cacode2+', serv2:'+serv2+', servcode2:'+servcode2)
	
				//check if there are dangerous goods used. If not, remove addon
				if (addon2 == 'DNG'){
					
					var dngexists2 = '';
					
					var returncols12r = new Array();
					returncols12r[0]=new nlobjSearchColumn('custrecord_sta_ufp_dnguncode', null, 'max');
					
					var filters12r = new Array();
					filters12r[0] = new nlobjSearchFilter('custrecord_sta_ufp_fulfillmentid', null,'is',recid);
					
					var searchresults12r = nlapiSearchRecord('customrecord_sta_uf_package',null, filters12r, returncols12r);
					
					if (searchresults12r){
					if(searchresults12r.hasOwnProperty('length')){
						var dngexists2 = searchresults12r[0].getValue('custrecord_sta_ufp_dnguncode',null,'max');
						//nlapiLogExecution('debug', 'dngexists2:'+dngexists2)
					}}//end searchresults12
					
					if (dngexists2 == ''){
						//nlapiLogExecution('debug', 'dngexists2:'+dngexists2)
						addon2 = '';
					}
				}
				
				if (addon2 != ''){
					srvaddobj2.push({
						id : addon2
					    });
				}
				
				
				//delivery term data
				var dtrec2=nlapiLoadRecord('customrecord_sta_uf_deliveryterms',dtermidr);
				var recpays2 = dtrec2.getFieldValue('custrecord_sta_ufds_rpay');
				if (recpays2==null) {recpays2='';}
			}
			//return shipment ends
			
			//customer agreement no
			//if (recpays == 'T'){
			//if (recpays == 'T' && !isEmpty(d_entity)){
			if (recpays == 'T' && !isEmpty(d_entity) && onlyreturnshipment=='F'){
				var agrnocus = '';
				
				var returncols7 = new Array();
		    	returncols7[0]=new nlobjSearchColumn('custrecord_sta_ufc_custno');
				
		    	var filters7 = new Array();
				filters7[0] = new nlobjSearchFilter('custrecord_sta_ufc_carrier', null,'is',carrier);
				filters7[1] = new nlobjSearchFilter('custrecord_sta_ufc_customer', null,'is',d_entity);
				
				var searchresults7 = nlapiSearchRecord('customrecord_sta_uf_agreements',null, filters7, returncols7);
						
				if (searchresults7){
					if(searchresults7.hasOwnProperty('length')){
						var searchresult7 = searchresults7[0];
						agrnocus = searchresult7.getValue('custrecord_sta_ufc_custno');
				}}
				
				if (agrnocus == ''){
					
					errorobj.push({
						type : "Error",
						field : "carrier",
						messageCode : "",
						message : "There is no carrier agreement code/customer number defined in Customer agreement numbers.",
					    })
					
					var errors = JSON.stringify(errorobj);
					
					var Params = { 
							custscript_sta_uf_error : errors,
					};
					
					nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
					return;
				}
				
				srvaddobj.push({
					id : "RPAY",
					custNo : agrnocus
				    });
				
				//freightPayer
				var returncols8 = new Array();
		    	returncols8[0]=new nlobjSearchColumn('billaddress1');
		    	returncols8[1]=new nlobjSearchColumn('billaddress2');
		    	returncols8[2]=new nlobjSearchColumn('billzipcode');
		    	returncols8[3]=new nlobjSearchColumn('billcity');
		    	returncols8[4]=new nlobjSearchColumn('billcountry');
		    	returncols8[5]=new nlobjSearchColumn('isdefaultbilling');
		    	returncols8[6]=new nlobjSearchColumn('address1');
		    	returncols8[7]=new nlobjSearchColumn('address2');
		    	returncols8[8]=new nlobjSearchColumn('zipcode');
		    	returncols8[9]=new nlobjSearchColumn('city');
		    	returncols8[9]=new nlobjSearchColumn('country');
		    	
				
		    	var filters8 = new Array();
				filters8[0] = new nlobjSearchFilter('internalid', null,'is',d_entity);
				
				var searchresults8 = nlapiSearchRecord('customer',null, filters8, returncols8);
						
				if (searchresults8){
					if(searchresults8.hasOwnProperty('length')){
						var searchresult8 = searchresults8[0];
						var f_addr1 = searchresult8.getValue('billaddress1');
						var f_addr2 = searchresult8.getValue('billaddress2');
						var f_zip = searchresult8.getValue('billzipcode');
						var f_city = searchresult8.getValue('billcity');
						var f_country = searchresult8.getValue('billcountry');
						var e_def = searchresult8.getValue('isdefaultbilling');
						var e_addr1 = searchresult8.getValue('address1');
						var e_addr2 = searchresult8.getValue('address2');
						var e_zip = searchresult8.getValue('zipcode');
						var e_city = searchresult8.getValue('city');
						var e_country = searchresult8.getValue('country');
						
						if (f_addr1==null) {f_addr1='';}
						if (f_addr2==null) {f_addr2='';}
						if (f_zip==null) {f_zip='';}
						if (f_city==null) {f_city='';}
						if (f_country==null) {f_country='';}
						
						if (e_addr1==null) {e_addr1='';}
						if (e_addr2==null) {e_addr2='';}
						if (e_zip==null) {e_zip='';}
						if (e_city==null) {e_city='';}
						if (e_country==null) {e_country='';}
						
						//nlapiLogExecution('debug', 'e_def:'+e_def+', f_addr1:'+f_addr1+', e_addr1:'+e_addr1)
						
						if (e_def == 'T'){
							var f_addr1 = e_addr1;
							var f_addr2 = e_addr2;
							var f_zip = e_zip;
							var f_city = e_city;
							var f_country = e_country;
						}
				}}
			}//end recpays == 'T'
			
			//return shipment
			//own agreement no
			if (recpays2 == 'T' && createreturnshp == 'T'){
				
				srvaddobj2.push({
					id : "RPAY",
					custNo : agrno2
				    });
	
			}//end recpays == 'T'
			//return shipment ends
			
			//carrier delivery term and location
			if (onlyreturnshipment=='F') {
				var termsCode='';
				var termsLocation='';
				
				var returncols9 = new Array();
				returncols9[0]=new nlobjSearchColumn('custrecord_sta_ufdt_termcode');
				returncols9[1]=new nlobjSearchColumn('custrecord_sta_ufdt_location');
				
				var filters9 = new Array();
				filters9[0] = new nlobjSearchFilter('custrecord_sta_ufdt_carrier', null,'is',carrier);
				filters9[1] = new nlobjSearchFilter('custrecord_sta_ufdt_term', null,'is',dt);
				
				var searchresults9 = nlapiSearchRecord('customrecord_sta_uf_termcode',null, filters9, returncols9);
						
				if (searchresults9){
					if(searchresults9.hasOwnProperty('length')){
						var searchresult9 = searchresults9[0];
						termsCode = searchresult9.getValue('custrecord_sta_ufdt_termcode');
						termsLocation = searchresult9.getValue('custrecord_sta_ufdt_location');
						
						if (termsCode == null){termsCode='';}
						if (termsLocation == null){termsLocation='';}
				}}
			}
			
			//carrier delivery term and location, return shipment
			if (createreturnshp == 'T'){
				
				var termsCode2='';
				var termsLocation2='';
				
				var returncols9r = new Array();
				returncols9r[0]=new nlobjSearchColumn('custrecord_sta_ufdt_termcode');
				returncols9r[1]=new nlobjSearchColumn('custrecord_sta_ufdt_location');
				
				var filters9r = new Array();
				filters9r[0] = new nlobjSearchFilter('custrecord_sta_ufdt_carrier', null,'is',carrier2r);
				filters9r[1] = new nlobjSearchFilter('custrecord_sta_ufdt_term', null,'is',dtermidr);
				
				var searchresults9r = nlapiSearchRecord('customrecord_sta_uf_termcode',null, filters9r, returncols9r);
						
				if (searchresults9r){
					if(searchresults9r.hasOwnProperty('length')){
						var searchresult9r = searchresults9r[0];
						termsCode2 = searchresult9r.getValue('custrecord_sta_ufdt_termcode');
						termsLocation2 = searchresult9r.getValue('custrecord_sta_ufdt_location');
						
						if (termsCode2 == null){termsCode2='';}
						if (termsLocation2 == null){termsLocation2='';}
				}}
			}
			
			//sales order data
			if(!isEmpty(d_entity)){
				var otherrefnum=nlapiLookupField('salesorder', d_createdfrom, 'otherrefnum');
				var sonumber=nlapiLookupField('salesorder', d_createdfrom, 'tranid');
			}
			
			
			//package data, search only if there is no new packages added 2021-10-23
			if (linecount == -1){
				var returncols10 = new Array();
				returncols10[0]=new nlobjSearchColumn('custrecord_sta_ufp_qty');
				returncols10[1]=new nlobjSearchColumn('custrecord_sta_ufp_grossweight');
				returncols10[2]=new nlobjSearchColumn('custrecord_sta_ufp_volume');
				returncols10[3]=new nlobjSearchColumn('custrecord_sta_ufp_packagecode');
				returncols10[4]=new nlobjSearchColumn('custrecord_sta_ufp_contents');
				returncols10[5]=new nlobjSearchColumn('custrecord_sta_ufp_dnguncode');
				returncols10[6]=new nlobjSearchColumn('custrecord_sta_ufp_dngpkcode');
				returncols10[7]=new nlobjSearchColumn('custrecord_sta_ufp_dngadrclass');
				returncols10[8]=new nlobjSearchColumn('internalid');
				returncols10[9]=new nlobjSearchColumn('custrecord_sta_ufp_carrier');
				
				var filters10 = new Array();
				filters10[0] = new nlobjSearchFilter('custrecord_sta_ufp_fulfillmentid', null,'is',recid);
				
				var searchresults10 = nlapiSearchRecord('customrecord_sta_uf_package',null, filters10, returncols10);
				
				if (searchresults10){
				if(searchresults10.hasOwnProperty('length'))
					{
					for ( var b = 0; searchresults10 != null && b < searchresults10.length; b++ ) 
						{
							var searchresult10 = searchresults10[b];
							var dnguncode = '';
							var qty = searchresult10.getValue('custrecord_sta_ufp_qty');
							var grossweight = searchresult10.getValue('custrecord_sta_ufp_grossweight');
							var volume = searchresult10.getValue('custrecord_sta_ufp_volume');
							var packagecodeid = searchresult10.getValue('custrecord_sta_ufp_packagecode');
							var contents = searchresult10.getValue('custrecord_sta_ufp_contents');
							var dnguncode = searchresult10.getValue('custrecord_sta_ufp_dnguncode');
							var dngpkcode = searchresult10.getValue('custrecord_sta_ufp_dngpkcode');
							var dngadrclass = searchresult10.getValue('custrecord_sta_ufp_dngadrclass');
							var pkgid = searchresult10.getValue('internalid');
							var carrier2 = searchresult10.getValue('custrecord_sta_ufp_carrier');
							
							if (carrier != carrier2){
								//nlapiLogExecution('debug', 'carrier:'+carrier+', carrier2:'+carrier2);
								
								errorobj.push({
									type : "Error",
									field : "carrier",
									messageCode : "",
									message : "Carrier on shipment header differs from carrier in package line. Please fix carrier information.",
									})
								
								var errors = JSON.stringify(errorobj);
								
								var Params = { 
										custscript_sta_uf_error : errors,
								};
								
								nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
								
								return;
							}
							
							var packagecode=nlapiLookupField('customrecord_sta_uf_packagecodes', packagecodeid, 'custrecord_sta_ufpc_code');
							
							//nlapiLogExecution('debug', 'packagecodeid:'+packagecodeid+', packagecode:'+packagecode);
							
							if (dnguncode != ''){			
								
								if (addon == ''){
									
									errorobj.push({
										type : "Error",
										field : "addon",
										messageCode : "",
										message : "There are dangerous goods reported but no add-on servece defined in delivery method.",
										})
									
									var errors = JSON.stringify(errorobj);
									
									var Params = { 
											custscript_sta_uf_error : errors,
									};
									
									nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
									return;
								}
								
								pkgobj.push({
									valuePerParcel : true,
									copies : qty,
									packageCode : packagecode,
									weight : grossweight,
									volume : volume,
									contents : contents,
									//marking : pkgid, //tulostuu rahtikirjaan
									dangerousGoods: {
										unCode : dnguncode,
										packageCode : dngpkcode,
										adrClass : dngadrclass
									}
									});
							}
							else {
								pkgobj.push({
									valuePerParcel : true,
									copies : qty,
									packageCode : packagecode,
									weight : grossweight,
									volume : volume,
									contents : contents,
									//marking : pkgid //tulostuu rahtikirjaan
									});
							}
							
							nlapiSubmitField('customrecord_sta_uf_package', pkgid, 'custrecord_sta_ufp_sent', 'T');
						}
				}}//end searchresults10
			}//2021-10-23
			
			var parcels = ({
					"parcels": pkgobj
				});
			
			if (onlyreturnshipment=='F') {
				var data1 = ({
				"sender": {
					"name": s_name,
					"address1": s_addr1,
					"address2": s_addr2,
					"zipcode": s_zip,
					"city": s_city,
					"country": s_country,
					"phone": s_addrphone,
					"email": s_email,
					"contact": s_contact,
					"quickId": s_quickid
				},
				"senderPartners": [{
		            "id": cacode,
		            "custNo": agrno,
		            "custNoIssuerCode": issueno,
					"ediAddress": ediaddress		 
		        }],
		        "receiver": {
		            "name": d_name,
		            "address1": d_addr1,
		            "address2": d_addr2,
		            "zipcode": d_zip,
		            "city": d_city,
		            "country": d_country,
		            //"phone": d_addrphone,
		            //"contact": d_contact
		            "phone": phone,
					"mobile": phone,
		            "email": email
		    	},
				"returnPart": {
					"name": s_name,
					"address1": cr_addr1,
					"address2": cr_addr2,
					"zipcode": cr_zip,
					"city": cr_city,
					"country": cr_country,
					"phone": cr_addrphone,
					"contact": cr_contact,
					//"quickId": s_quickid
				},
		    	"service": {
					"id": servcode,
					"addons": srvaddobj,
					"returnShipment": returnshipment
		    	},
		    	"parcels": pkgobj,
		    	//2022-05-19 "freeText1": Freetext1,
				"freeText1": sonumber,//2022-05-19
		    	"freeText2": Freetext2,
		    	"freeText3": Freetext3,
		    	"freeText4": Freetext4,
				//"orderNo": sonumber,
		    	//"senderReference": d_tranid,
				"orderNo": d_tranid,
		    	"senderReference": sonumber,
		    	"receiverReference": otherrefnum,
		    	"waybillCondition": s_conditiontxt,
		    	"termsCode": termsCode,
		    	"termsLocation": termsLocation,
		    	"waybillFreeText1": s_wbfreetxt1,
		    	"waybillFreeText2": s_wbfreetxt2,
		    	"waybillFreeText3": s_wbfreetxt3,
		    	"waybillFreeText4": s_wbfreetxt4,
		    	"waybillFreeText5": s_wbfreetxt5,
		    	"goodsDescription": goodsdescription
		    	})
			}
		    	
		    //return shipment Trimtex
		    if (createreturnshp == 'T'){
				var data2 = ({
				"sender": {
					"name": d_name,
					"address1": d_addr1,
					"address2": d_addr2,
					"zipcode": d_zip,
					"city": d_city,
					"country": d_country,
					//"phone": d_addrphone,
					//"contact": d_contact
					//"phone": phone,
					"mobile": phone,
					"email": email
				},
				"senderPartners": [{
					"id": cacode2,
					"custNo": agrno2,
					"custNoIssuerCode": issueno2,
					"ediAddress": ediaddress2		 
				}],
				"receiver": {
					"name": s_name,
					"address1": r_addr1,
					"address2": r_addr2,
					"zipcode": r_zip,
					"city": r_city,
					"country": r_country,
					"phone": r_addrphone,
					"contact": r_contact
				},
				"service": {
					"id": servcode2,
					"addons": srvaddobj2,
					"returnShipment": returnshipment
				},
				"parcels": pkgobj,
				//2022-05-19"freeText1": Freetext1,
				"freeText1": sonumber,//2022-05-19
				"freeText2": Freetext2,
				"freeText3": Freetext3,
				"freeText4": Freetext4,
				//"orderNo": sonumber,
				//"senderReference": d_tranid,
				"orderNo": d_tranid,
				"senderReference": sonumber,
				"receiverReference": otherrefnum,
				"waybillCondition": s_conditiontxt,
				"termsCode": termsCode,
				"termsLocation": termsLocation,
				"waybillFreeText1": s_wbfreetxt1,
				"waybillFreeText2": s_wbfreetxt2,
				"waybillFreeText3": s_wbfreetxt3,
				"waybillFreeText4": s_wbfreetxt4,
				"waybillFreeText5": s_wbfreetxt5,
				"goodsDescription": goodsdescription
				})
			}
			    	
			if (recpays == 'T' && f_addr1 != '' && f_addr1 != d_addr1){
				
				if (onlyreturnshipment=='F') {
					var data1 = ({
					"sender": {
						"name": s_name,
						"address1": s_addr1,
						"address2": s_addr2,
						"zipcode": s_zip,
						"city": s_city,
						"country": s_country,
						"phone": s_addrphone,
						"email": s_email,
						"contact": s_contact,
						"quickId": s_quickid
					},
					"senderPartners": [{
			            "id": cacode,
			            "custNo": agrno,
			            "custNoIssuerCode": issueno,
						"ediAddress": ediaddress
			        }],
			        "receiver": {
			            "name": d_name,
			            "address1": d_addr1,
			            "address2": d_addr2,
			            "zipcode": d_zip,
			            "city": d_city,
			            "country": d_country,
			            //"phone": d_addrphone,
			            //"contact": d_contact
			            "phone": phone,
						"mobile": phone,
			            "email": email
			    	},
					"returnPart": {
						"name": cr_name,
						"address1": cr_addr1,
						"address2": cr_addr2,
						"zipcode": cr_zip,
						"city": cr_city,
						"country": cr_country,
						"phone": cr_addrphone,
						"contact": cr_contact
						//"quickId": s_quickid
					},
			        "freightPayer": {
			            "name": d_name,
			            "address1": f_addr1,
			            "address2": f_addr2,
			            "zipcode": f_zip,
			            "city": f_city,
			            "country": f_country
			    	},
			    	"service": {
						"id": servcode,
						"addons": srvaddobj,
						"returnShipment": returnshipment
			    	},
			    	"parcels": pkgobj,
			    	//2022-05-19 "freeText1": Freetext1,
					"freeText1": sonumber,//2022-05-19
			    	"freeText2": Freetext2,
			    	"freeText3": Freetext3,
			    	"freeText4": Freetext4,
					//"orderNo": sonumber,
			    	//"senderReference": d_tranid,
					"orderNo": d_tranid,
					"senderReference": sonumber,
			    	"receiverReference": otherrefnum,
			    	"waybillCondition": s_conditiontxt,
			    	"termsCode": termsCode,
			    	"termsLocation": termsLocation,
			    	"waybillFreeText1": s_wbfreetxt1,
			    	"waybillFreeText2": s_wbfreetxt2,
			    	"waybillFreeText3": s_wbfreetxt3,
			    	"waybillFreeText4": s_wbfreetxt4,
			    	"waybillFreeText5": s_wbfreetxt5,
			    	"goodsDescription": goodsdescription
			    	})
				}
			    	
			    //return shipment Trimtex
			    if (createreturnshp == 'T'){
					var data2 = ({
					"sender": {
						"name": d_name,
						"address1": d_addr1,
						"address2": d_addr2,
						"zipcode": d_zip,
						"city": d_city,
						"country": d_country,
						//"phone": d_addrphone,
						//"contact": d_contact
						//"phone": phone,
						"mobile": phone,
						"email": email
					},
					"senderPartners": [{
						"id": cacode2,
						"custNo": agrno2,
						"custNoIssuerCode": issueno2,
						"ediAddress": ediaddress2
					}],
					"receiver": {
						"name": s_name,
						"address1": r_addr1,
						"address2": r_addr2,
						"zipcode": r_zip,
						"city": r_city,
						"country": r_country,
						"phone": r_addrphone,
						"contact": r_contact
					},
					"freightPayer": {
						"name": s_name,
						"address1": r_addr1,
						"address2": r_addr2,
						"zipcode": r_zip,
						"city": r_city,
						"country": r_country
						},
					"service": {
						"id": servcode2,
						"addons": srvaddobj2,
						"returnShipment": returnshipment
					},
					"parcels": pkgobj,
					//2022-05-19 "freeText1": Freetext1,
					"freeText1": sonumber,//2022-05-19
					"freeText2": Freetext2,
					"freeText3": Freetext3,
					"freeText4": Freetext4,
					//"orderNo": sonumber,
					//"senderReference": d_tranid,
					"orderNo": d_tranid,
					"senderReference": sonumber,
					"receiverReference": otherrefnum,
					"waybillCondition": s_conditiontxt,
					"termsCode": termsCode2,
					"termsLocation": termsLocation2,
					"waybillFreeText1": s_wbfreetxt1,
					"waybillFreeText2": s_wbfreetxt2,
					"waybillFreeText3": s_wbfreetxt3,
					"waybillFreeText4": s_wbfreetxt4,
					"waybillFreeText5": s_wbfreetxt5,
					"goodsDescription": goodsdescription
					})
			    	}
			}// end recpays == 'T' && f_addr1 != '' && f_addr1 != d_addr1
			
			//nlapiLogExecution('debug', 'data1',data1);
			
			/*
			laser-a5 (Single A5 label)
			laser-2a5 (Two A5 labels on A4 paper)
			laser-ste (Two STE labels (107x251 mm) on A4 paper)
			laser-a4 (Normal A4 used for waybills, customs declaration documents etc.)
			thermo-se (107 x 251 mm thermo STE label)
			thermo-190 (107 x 190 mm thermo label)
			thermo-brev3 (107 x 72 mm thermo label)
			thermo-165 (107 x 165 mm thermo label)
			 */
			if (onlyreturnshipment=='F') {
				if (storedshipments=='F'){
					var shipment = ({
						"printConfig": {
							"target1Media": p1value,
							"target1XOffset": p1x,
							"target1YOffset": p1y,
							"target2Media": p2value,
							"target2XOffset": p2x,
							"target2YOffset": p2y,
							"target2Options": [{
							  "key": "rotate",
							  "value": "180"
							}],
							"target3Media": p3value,
							"target3XOffset": p3x,
							"target3YOffset": p3y,
							"target4Media": p4value,
							"target4YOffset": p4x,
						   "target4XOffset": p4y,
						},
						"shipment": data1
					});
					
					var data3 = JSON.stringify(shipment);
					var url = "https://api.unifaun.com/rs-extapi/v1/shipments";
				}
				else {
					var data3 = JSON.stringify(data1);
					var url = "https://api.unifaun.com/rs-extapi/v1/stored-shipments";
				}
				
				var cred = userid +':'+ secret;
				
				var headers = new Array();
				headers['Accept'] = 'application/json';
				headers['Content-Type'] = 'application/json;charset=UTF-8';
				headers['Authorization'] =   'Basic '+nlapiEncrypt(cred, 'base64');
				
				nlapiLogExecution('debug', 'To nShift 1:', data3)
				var data4log = JSON.stringify(data2);
				//nlapiLogExecution('debug', 'To nShift 2 (test):', data4log)
				
				var context = nlapiGetContext();
				var environment = context.getEnvironment();
				//nlapiLogExecution('debug', 'environment:'+environment+', userid:'+userid);
				
				/*if (environment == "PRODUCTION" && login != '3266'){
					nlapiLogExecution('debug', 'login is not 3266');
				}*/
				
				/*if (environment == "PRODUCTION" && login == '3266'){
					nlapiLogExecution('debug', 'login is 3266');
				}*/
			}
			
			if (environment == "PRODUCTION" && login != '3266' && login != '105795')
			{	
				if (onlyreturnshipment=='F') {
					//nlapiLogExecution('debug', 'sending');
					var response = nlapiRequestURL(url, data3, headers, "POST");
					var res = response.getCode();
					var body = response.getBody();
					nlapiLogExecution('debug', 'nShift response code:', res);
					nlapiLogExecution('debug', 'nShift response:', body);
					
					/*if (storedshipments=='F'){
					if (res == 201 && returnshipment=='false'){
						body = body.substring(1, body.length-1);
						nlapiLogExecution('debug', 'body', body);
					}
					}*/
					
					var datain = '';
					if(!isEmpty(res)){
						datain = JSON.parse(body);
					}
					
					if (res == 204 && isEmpty(res)){
						
						errorobj.push({
							type : "Error",
							field : "",
							messageCode : "",
							message : "nShift returned error 204 but no error message. Please check shipment from nShift portal",
							})
						
						var errors = JSON.stringify(errorobj);
						
						var Params = { 
								custscript_sta_uf_error : errors,
						};
						nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
						return;
						
					}
					
					
					if (res == 201){
						var id='';
						var shipmentNo='';
						
						for (var s=0; s<datain.length; s++) {
							var shipments = datain[s];
							
							var status = shipments["status"];
							
							if (s==0){
								id = shipments["id"]; 
								shipmentNo = shipments["shipmentNo"];
							}
							else {
								id = id+', '+shipments["id"]; 
								shipmentNo = shipmentNo+', '+shipments["shipmentNo"];
							}
							
							if (storedshipments=='F' && s==0){
								for (var p=0; p<shipments.parcels.length; p++) {
									var packages = shipments.parcels[p];
									var parcelNo = packages["parcelNo"];
									//nlapiLogExecution('debug', 'response_'+p, 'parcelNo:'+parcelNo);
									
									var returncols11 = new Array();
									returncols11[0]=new nlobjSearchColumn('internalid');
									
									var filters11 = new Array();
									filters11[0] = new nlobjSearchFilter('custrecord_sta_ufp_fulfillmentid', null,'is',recid);
									
									var searchresults11 = nlapiSearchRecord('customrecord_sta_uf_package',null, filters11, returncols11);
									
									if (searchresults11){
									if(searchresults11.hasOwnProperty('length'))
										{
										for ( var q = 0; searchresults11 != null && q < searchresults11.length; q++ ) 
											{
												var searchresult11 = searchresults11[q];
												
												if (p == q){
													var pkgid = searchresult11.getValue('internalid');
													nlapiSubmitField('customrecord_sta_uf_package', pkgid, 'custrecord_sta_ufp_parcelno', parcelNo);
												}
											}
									}}//end searchresults11
								}
								
								//Fetch documents
								var url2 = url+'/'+id+'/pdfs?inlinePdf=true';
								
								var response2 = nlapiRequestURL(url2, null, headers, "GET");
								var body2 = response2.getBody();
								var res2 = response2.getCode();
								nlapiLogExecution('debug', 'nShift response code 2:', res2);
								nlapiLogExecution('debug', 'nShift response 2:', body2);
								
								var datain2 = JSON.parse(body2);
								
								if (res2 != 200) {
									for (var e=0; e<datain2.length; e++) {
										var errors = datain2[e];
										
										var cnte = datain2.length;
										//nlapiLogExecution('debug', 'cnte:'+cnte);
										
										var type = errors["type"];
										var field = errors["field"];
										var messageCode = errors["messageCode"];
										var message = errors["message"];
										
										//nlapiLogExecution('error', 'type:'+type+', field:'+field+', messageCode:'+messageCode,'message:'+message);
										
										errorobj.push({
											type : type,
											field : field,
											messageCode : messageCode,
											message : message,
											});
									}//end e
								
									var errors = JSON.stringify(errorobj)
									
									var Params = { 
											custscript_sta_uf_error : errors,
									};
									nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
									
									return;
								}
								
								var fnro = 0;
								
								for (var i=0; i<datain2.length; i++) {
									var documents = datain2[i];
									
									var cnt = datain2.length;
									
									var id2 = documents["id"];
									var pdf2 = documents["pdf"];
									var description2 = documents["description"];
									
									//nlapiLogExecution('debug', 'response2:'+i, 'id2:'+id2+', description2:'+description2);
									//nlapiLogExecution('debug', 'response2:'+i, 'pdf2:'+pdf2);
									
									fnro = i+1;
									var filename = transactionnumber+'_'+description2+'_'+fnro+'_'+id2+'.pdf';
									
									var file = nlapiCreateFile(filename, 'PDF', pdf2);
									file.setFolder(folder);
									var fileid = nlapiSubmitFile(file);
									
									if (i==0){
										nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc1', fileid);
									}
									
									if (i==1){
										nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc2', fileid);
									}
									
									if (i==2){
										nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc3', fileid);
									}
									
								}//end i
								//End of Fetch documents
							}//End storedshipments=='F'
						}
					}
					
					//error
					if (res != 201) {
						var errorobj = [];
						for (var e=0; e<datain.length; e++) {
							var errors = datain[e];
							
							var cnte = datain.length;
							//nlapiLogExecution('debug', 'cnte:'+cnte);
							
							var type = errors["type"];
							var field = errors["field"];
							var messageCode = errors["messageCode"];
							var message = errors["message"];
							
							//nlapiLogExecution('error', 'type:'+type+', field:'+field+', messageCode:'+messageCode,'message:'+message);
							
							errorobj.push({
								type : type,
								field : field,
								messageCode : messageCode,
								message : message,
								});
						}//end e
					
						var errors = JSON.stringify(errorobj)
						
						var Params = { 
								custscript_sta_uf_error : errors,
						};
						nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
						
						return;
					}
					
					nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_shipmentid', id);
					if (storedshipments=='F'){
						nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_waybill', shipmentNo);
					}
				}
				
				//nlapiLogExecution('debug', '1701:createreturnshp:'+createreturnshp+' ,storedshipments:'+storedshipments);
				//if (createreturnshp == 'T' && storedshipments == 'T'){
				if (createreturnshp == 'T'){
					
					if (storedshipments == 'T'){
					
						var data4 = JSON.stringify(data2);
						var url = "https://api.unifaun.com/rs-extapi/v1/stored-shipments";
						
						nlapiLogExecution('debug', 'To nShift 2:', data4)
						
						var response = nlapiRequestURL(url, data4, headers, "POST");
						var res2 = response.getCode();
						var body2 = response.getBody();
						nlapiLogExecution('debug', 'nShift response code 3:', res2);
						nlapiLogExecution('debug', 'nShift response 3:', body2);
						
						var datain2 = JSON.parse(body2);
						
						if (res2 == 201){
							var id2='';
							var shipmentNo2='';
							
							for (var s=0; s<datain2.length; s++) {
								var shipments2 = datain2[s];
								
								var status2 = shipments2["status"];
								
								if (s==0){
									id2 = shipments2["id"];
									shipmentNo2 = shipments["shipmentNo"];
								}
								else {
									id2 = id2+', '+shipments2["id"];
									shipmentNo2 = shipmentNo2+', '+shipments["shipmentNo"];									
								}
							}
						}
						
						if (res2 != 201) {
							var errorobj = [];
							for (var e=0; e<datain2.length; e++) {
								var errors = datain2[e];
								
								var cnte = datain2.length;
								//nlapiLogExecution('debug', 'cnte:'+cnte);
								
								var type = errors["type"];
								var field = errors["field"];
								var messageCode = errors["messageCode"];
								var message = errors["message"];
								
								//nlapiLogExecution('error', 'type:'+type+', field:'+field+', messageCode:'+messageCode,'message:'+message);
								
								errorobj.push({
									type : type,
									field : field,
									messageCode : messageCode,
									message : message,
									});
							}//end e
						
							var errors = JSON.stringify(errorobj)
							
							var Params = { 
									custscript_sta_uf_error : errors,
							};
							nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
							
							return;
						}
					}
					else if (storedshipments == 'F'){
						
						var shipment = ({
							"printConfig": {
								"target1Media": p1value,
								"target1XOffset": p1x,
								"target1YOffset": p1y,
								"target2Media": p2value,
								"target2XOffset": p2x,
								"target2YOffset": p2y,
								"target2Options": [{
								  "key": "rotate",
								  "value": "180"
								}],
								"target3Media": p3value,
								"target3XOffset": p3x,
								"target3YOffset": p3y,
								"target4Media": p4value,
								"target4YOffset": p4x,
							   "target4XOffset": p4y,
							},
							"shipment": data2
						});
						
						var data5 = JSON.stringify(shipment);
						var url = "https://api.unifaun.com/rs-extapi/v1/shipments";
						
						nlapiLogExecution('debug', 'To nShift 3:', data5)
						
						var response = nlapiRequestURL(url, data5, headers, "POST");
						var res2 = response.getCode();
						var body2 = response.getBody();
						nlapiLogExecution('debug', 'nShift response code 3:', res2);
						nlapiLogExecution('debug', 'nShift response 3:', body2);
						
						if (!isEmpty(body2)){//2022-06-01
							var datain2 = JSON.parse(body2);	
						}
						
						if (res2 == 201){
							var id2='';
							var shipmentNo2='';
							
							for (var s=0; s<datain2.length; s++) {
								var shipments2 = datain2[s];
								
								var status2 = shipments2["status"];
								
								if (s==0){
									id2 = shipments2["id"];
									shipmentNo2 = shipments["shipmentNo"];									
								}
								else {
									id2 = id2+', '+shipments2["id"]; 
									shipmentNo2 = shipmentNo2+', '+shipments["shipmentNo"];
								}
							}
						}
						
						if (res2 != 201) {
							var errorobj = [];
							for (var e=0; e<datain2.length; e++) {
								var errors = datain2[e];
								
								var cnte = datain2.length;
								//nlapiLogExecution('debug', 'cnte:'+cnte);
								
								var type = errors["type"];
								var field = errors["field"];
								var messageCode = errors["messageCode"];
								var message = errors["message"];
								
								//nlapiLogExecution('error', 'type:'+type+', field:'+field+', messageCode:'+messageCode,'message:'+message);
								
								errorobj.push({
									type : type,
									field : field,
									messageCode : messageCode,
									message : message,
									});
							}//end e
						
							var errors = JSON.stringify(errorobj)
							
							var Params = { 
									custscript_sta_uf_error : errors,
							};
							nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
							
							return;
						}
						
						//Fetch documents
							var url2 = url+'/'+id2+'/pdfs?inlinePdf=true';
							
							var response2 = nlapiRequestURL(url2, null, headers, "GET");
							var body2 = response2.getBody();
							var res2 = response2.getCode();
							nlapiLogExecution('debug', 'nShift response code 4:', res2);
							nlapiLogExecution('debug', 'nShift response 4:', body2);
							
							var datain2 = JSON.parse(body2);
							
							if (res2 != 200) {
								for (var e=0; e<datain2.length; e++) {
								    var errors = datain2[e];
								    
								    var cnte = datain2.length;
								    //nlapiLogExecution('debug', 'cnte:'+cnte);
								    
									var type = errors["type"];
									var field = errors["field"];
									var messageCode = errors["messageCode"];
									var message = errors["message"];
									
									//nlapiLogExecution('error', 'type:'+type+', field:'+field+', messageCode:'+messageCode,'message:'+message);
									
									errorobj.push({
										type : type,
										field : field,
										messageCode : messageCode,
										message : message,
									    });
								}//end e
							
								var errors = JSON.stringify(errorobj)
								
								var Params = { 
										custscript_sta_uf_error : errors,
								};
								nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_error_sl', 'customdeploy_sta_uf_error_sl', null, Params);
								
								return;
							}
							
							var fnro = 0;
							
							for (var i=0; i<datain2.length; i++) {
							    var documents = datain2[i];
							    
							    var cnt2 = datain2.length;
							    
							    var id3 = documents["id"];
								var pdf3 = documents["pdf"];
								var description2 = documents["description"];
								
								//nlapiLogExecution('debug', 'response2:'+i, 'id2:'+id2+', description2:'+description2);
								//nlapiLogExecution('debug', 'response2:'+i, 'pdf2:'+pdf2);
								
								fnro = i+1;
								var filename = transactionnumber+'_'+description2+'_'+fnro+'_'+id3+'.pdf';
								
							    var file = nlapiCreateFile(filename, 'PDF', pdf3);
							    file.setFolder(folder);
							    var fileid = nlapiSubmitFile(file);
							    
							    if (i==0){
							        nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc4', fileid);
							    }
							    
							    if (i==1){
							        nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc5', fileid);
							    }
							    
							    if (i==2){
							        nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_doc6', fileid);
							    }
							    
							}//end i
							//End of Fetch documents
						
					}//storedshipments == 'F'
					
					nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_shipmentid2', id2);
					nlapiSubmitField('itemfulfillment', recid, 'custbodysta_uf_deliverymethod2', dmethodidr);//2020-09-11
					if (storedshipments=='F'){
						nlapiSubmitField('itemfulfillment', recid, 'custbody_sta_uf_waybill2', shipmentNo2);
					}
					
				}//createreturnshp == 'T'

			}//end environment == "PRODUCTION"
			else if (onlyreturnshipment=='T') {
//Missing functionality				
				nlapiLogExecution('debug', 'To nShift data2:', JSON.stringify(data2))
				
				
			}
			
			if (cnt == 1 && cnt2 == 0 && storedshipments=='F'){
				var Params = { custscript_sta_uf_fileid : fileid};
				nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_print_sl', 'customdeploy_sta_uf_print_sl', null, Params);
			}
			else {
				//var Params = { custparam_tranid : fulfillment};
				//nlapiSetRedirectURL('SUITELET', 'customscript_sta_uf_packages_sl', 'customdeploy_sta_uf_packages_sl', null, Params);
				nlapiSetRedirectURL('RECORD', 'itemfulfillment', recid, false);
				//response.write('<html><body><script>window.close();</script></body></html>');	//2021-10-23
			}
		} //send=='T'
		else {
			response.write('<html><body><script>window.close();</script></body></html>');	
		}
	} //end POST
	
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
}
