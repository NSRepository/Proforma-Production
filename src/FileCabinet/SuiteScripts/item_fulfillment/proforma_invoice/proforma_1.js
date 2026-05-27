/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define([
  'N/redirect',
  './ProformaUIService',
  './ProformaRecordService'
], (redirect, uiService, recordService) => {

  const beforeLoad = (ctx) => {
    if (ctx.type !== ctx.UserEventType.CREATE) return;

    // Extract ONLY allowed objects
    uiService.render({
      form: ctx.form,
      record: ctx.newRecord,
      requestParams: ctx.request.parameters
    });
    ctx.form.clientScriptModulePath = './proforma_save_print.js';
  };

  const afterSubmit = (ctx) => {
    if (ctx.type !== ctx.UserEventType.CREATE) return;

    const proformaId = recordService.process({
      recordType: ctx.newRecord.type,
      recordId: ctx.newRecord.id,
      selectedLines: ctx.newRecord
    });

    redirect.toRecord({
      type: ctx.newRecord.type,
      id: proformaId,
      isEditMode: false
    });
  };

  return { beforeLoad, afterSubmit };
});
