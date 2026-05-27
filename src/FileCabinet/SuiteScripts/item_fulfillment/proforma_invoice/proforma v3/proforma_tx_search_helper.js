/**
 * @NApiVersion 2.x
 * @NModuleScope Public
 * handles search operations for Proforma Invoices
 */
define(['N/search', 'N/log', 'N/format'], (search, log, format) => {
  /**
   * @description - Find item fulfillments based on the provided record and request parameters.
   * @param {*} param - Filter criteria based on the UI.
   * @returns {Array} - A list of item fulfillments matching the criteria.
   */
  function normalizeDate(input) {
    if (!input) return null;

    const dateObj = input instanceof Date ? input : new Date(input);

    if (isNaN(dateObj.getTime())) {
      throw new Error('Invalid date input');
    }

    return format.format({
      value: dateObj,
      type: format.Type.DATE,
    });
  }

  const findFulfillments = ({ requestParams }) => {
    log.debug('Finding Fulfillments', requestParams);
    let hasCriteria = false;
    try {
      const filters = [['mainline', 'is', 'T']];
      if (requestParams.custrecord_tx_proforma_customer) {
        hasCriteria = true;
        filters.push('AND', ['entity', 'anyof', requestParams.custrecord_tx_proforma_customer]);
      }
      if (requestParams.custrecord_tx_proforma_ship_country) {
        hasCriteria = true;
        filters.push('AND', [
          'formulatext:{shipcountry}',
          'is',
          requestParams.custrecord_tx_proforma_ship_country,
        ]);
      }
      if (requestParams.custrecord_tx_proforma_if_currency) {
        hasCriteria = true;
        filters.push('AND', [
          'currency',
          'anyof',
          requestParams.custrecord_tx_proforma_if_currency,
        ]);
      }

      // Date range filters
      var fromDate = normalizeDate(requestParams.custrecord_tx_proforma_if_from_date);
      var toDate = normalizeDate(requestParams.custrecord_tx_proforma_if_to_date);
      log.debug('Normalized Dates', { fromDate, toDate });
      if (fromDate && toDate) {
        hasCriteria = true;
        filters.push('AND');
        filters.push(['trandate', 'within', fromDate, toDate]);
      } else if (fromDate) {
        hasCriteria = true;
        filters.push('AND');
        filters.push(['trandate', 'onorafter', fromDate]);
      } else if (toDate) {
        hasCriteria = true;
        filters.push('AND');
        filters.push(['trandate', 'onorbefore', toDate]);
      }
      // end date range filters
      if (!hasCriteria) {
        log.debug('No criteria provided, returning empty results.');
        return [];
      }
      const sFulfillment = search.create({
        type: search.Type.ITEM_FULFILLMENT,
        filters,
        columns: ['internalid', 'tranid', 'trandate', 'statusref', 'location'],
      });
      const results = [];
      const searchResults = sFulfillment.run().getRange({
        start: 0,
        end: 20, // TODO: make this dynamic or paginated
      });
      if (!searchResults || !searchResults.length) {
        log.debug('No fulfillments found matching criteria.');
        return results;
      }
      log.debug({
        title: 'SearchService - findFulfillments()',
        details: 'Number Fulfillments Found: ' + searchResults.length,
      });
      searchResults.forEach((r) => {
        results.push({
          id: r.getValue('internalid'),
          tranid: r.getValue('tranid'),
          date: r.getValue('trandate'),
          status: r.getText('statusref'),
          location: r.getText('location'),
        });
        return true;
      });
      return results;
    } catch (error) {
      log.error({
        title: 'SearchService - findFulfillments()',
        details: 'Error finding fulfillments: ' + error.message,
      });
      return [];
    }
  };
  /**
   * Search for line items in the selected item fulfillments.
   * @param {Array} selectedFulfillmentsId - The IDs of the selected item fulfillments.
   * @returns {Array} - A list of line items for all the selected item fulfillments.
   */
  const searchLineItemsFulfillments = (selectedFulfillmentIds) => {
    try {
      const fulfillmentIds = normalizeInternalIds(selectedFulfillmentIds);
      if (!fulfillmentIds.length) {
        log.debug({
          title: 'SearchService - searchLineItemsFulfillments()',
          details: 'No valid fulfillment IDs:',
        });
        return;
      }
      log.debug("ITEM FULFILLMENT ID:", selectedFulfillmentIds);
      const proformaSearch = search.load({
        id: 'customsearch2416'//'customsearch14567', // TODO: Load the saved search change ID in Production or make it dynamic(e.g. via script parameter).
      });
      proformaSearch.filters.push(
        search.createFilter({
          name: 'internalid',
          operator: search.Operator.ANYOF,
          values: selectedFulfillmentIds,
        })
      );
      log.debug({
        title: 'SearchService - searchLineItemsFulfillments()',
        details: 'Filters: ' + JSON.stringify(proformaSearch.filters),
      });
      const results = proformaSearch.run().getRange({ start: 0, end: 1000 }); // TODO: make this dynamic or paginated(e.g. via script parameter).
      return results;
    } catch (error) {
      log.error({
        title: 'SearchService - searchLineItemsFulfillments()',
        details: 'Error searching line items: ' + error.message,
      });
      return [];
    }
  };


  const getPackageData = (fulfillmentId) => {

        const results = [];

        const savedSearch = search.load({
            id: 'customsearch_proforma_tx_package_count'
        });

        savedSearch.filters.push(
            search.createFilter({
                name: 'custrecord_sta_ufp_fulfillmentid',
                operator: search.Operator.ANYOF,
                values: fulfillmentId
            })
        );

        const pagedData = savedSearch.runPaged({ pageSize: 1000 });

        pagedData.pageRanges.forEach(pageRange => {
            const page = pagedData.fetch({ index: pageRange.index });

            page.data.forEach(result => {
              log.debug("SEARCH HELPER: getPackageData() - RESULT" ,result);
                const parcelCount = result.getValue({
                    name: 'custrecord_sta_ufp_parcelno',
                    summary: search.Summary.COUNT
                });

                const grossWeight = result.getValue({
                    name: 'custrecord_sta_ufp_grossweight',
                    summary: search.Summary.SUM
                });

                results.push({
                    grossWeight,
                    parcelCount
                });
            });
        });
        log.debug("SEARCH HELPER: getPackageData() - RESULT" ,results);
        return results;
    };
  /**
   * Normalizes internal IDs by converting them to integers.
   * @param {*} value - The value to normalize.
   * @returns {Array} - An array of normalized internal IDs.
   */
  const normalizeInternalIds = (value) => {
    if (!value) return [];
    // If already an array
    if (Array.isArray(value)) {
      return value
        .flat()
        .map((v) => Number(v))
        .filter((v) => Number.isInteger(v));
    }
    // If comma-separated string
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isInteger(v));
    }
    // Single numeric value
    const num = Number(value);
    return Number.isInteger(num) ? [num] : [];
  };
  return { findFulfillments, searchLineItemsFulfillments, getPackageData};
});
