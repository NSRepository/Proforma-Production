/**
 * SO Unifaun Packages - Sales Order User Event
 * 
 * Adds "Unifaun Packages" button to Sales Order view if item fulfillment exists.
 * Opens the Unifaun Packages Suitelet to manage shipment creation and packaging.
 * 
 * Version    Date            Author                 Remarks
 * 2.1        01 Apr 2026     Senior Dev Refactor    SS2.1 conversion, clean architecture
 * 
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */

define([
    'N/record',
    'N/search',
    'N/url'
], function(record, search, url) {

    // ============ CONFIGURATION ============
    
    const CONFIG = {
        SO_STATUS: 'Pending Approval',
        SUITELET: {
            SCRIPT_ID: 'customscript_sta_uf_packages_sl',
            DEPLOY_ID: 'customdeploy_sta_uf_packages_sl'
        },
        BUTTON: {
            ID: 'custpage_sta_btn_unifaun',
            LABEL: 'Unifaun Packages'
        },
        SEARCH: {
            FILTER_TYPE: 'ItemShip'
        }
    };

    // ============ MAIN ENTRY POINT ============
    
    /**
     * Before Load entry point - adds Unifaun button to SO view
     * @param {Object} scriptContext Context object
     * @param {String} scriptContext.type Execution type (view, create, edit, copy, inline)
     * @param {Object} scriptContext.form Form object
     * @param {Object} scriptContext.request Request object
     */
    function beforeLoad(scriptContext) {
        if (scriptContext.type !== scriptContext.UserEventType.VIEW) {
            return;
        }

        try {
            var soId = scriptContext.form.clientContext.recordId;
            var soRec = record.load({
                type: record.Type.SALES_ORDER,
                id: soId
            });

            // Check if SO status allows button display
            var soStatus = soRec.getValue('status');
            if (soStatus === CONFIG.SO_STATUS) {
                return; // Don't show button for pending approval SOs
            }

            // Find related item fulfillment
            var fulfillmentId = findItemFulfillment(soId);
            
            if (fulfillmentId) {
                addUnifaunButton(scriptContext.form, fulfillmentId);
            }

        } catch (e) {
            log.error({
                title: 'Error in beforeLoad',
                details: e.name + ': ' + e.message
            });
        }
    }

    // ============ HELPER FUNCTIONS ============
    
    /**
     * Find Item Fulfillment record created from Sales Order
     * @param {String} soId Sales Order internal ID
     * @returns {String} Fulfillment ID or empty string if not found
     */
    function findItemFulfillment(soId) {
        try {
            var searchResults = search.create({
                type: 'transaction',
                filters: [
                    ['createdfrom', 'is', soId],
                    'AND',
                    ['type', 'anyOf', 'ItemShip']
                ],
                columns: ['internalid']
            }).run().getRange({
                start: 0,
                end: 1
            });

            return searchResults.length > 0 ? searchResults[0].id : '';

        } catch (e) {
            log.error({
                title: 'Error finding fulfillment',
                details: e.message
            });
            return '';
        }
    }

    /**
     * Add Unifaun Packages button to form
     * @param {Object} form Form object
     * @param {String} fulfillmentId Item Fulfillment internal ID
     */
    function addUnifaunButton(form, fulfillmentId) {
        try {
            // Build Suitelet URL with fulfillment parameter
            var suiteLetUrl = url.resolveScript({
                scriptId: CONFIG.SUITELET.SCRIPT_ID,
                deploymentId: CONFIG.SUITELET.DEPLOY_ID,
                returnExternalUrl: false
            });
            suiteLetUrl += '&custparam_tranid=' + fulfillmentId;

            // Create button click handler
            var buttonScript = 'window.open(\'' + suiteLetUrl + '\');';

            // Add button to form
            form.addButton({
                id: CONFIG.BUTTON.ID,
                label: CONFIG.BUTTON.LABEL,
                functionName: buttonScript
            });

            // Hide old button if exists
            try {
                var oldButton = form.getButton('unifaunpackages');
                if (oldButton) {
                    oldButton.setVisible(false);
                }
            } catch (e) {
                // Old button doesn't exist, continue
            }

        } catch (e) {
            log.error({
                title: 'Error adding button',
                details: e.message
            });
        }
    }

    return {
        beforeLoad: beforeLoad
    };
});
