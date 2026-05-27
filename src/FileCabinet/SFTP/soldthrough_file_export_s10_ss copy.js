/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 * 
 */
define(['N/task', 'N/log','N/runtime'], (task, log, runtime) => {


    const getCsvTimeGenerated = () => {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const min = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        const timestamp = `${yyyy}${mm}${dd}${hh}${min}${ss}`;
        log.debug('timestamp', timestamp);
        return timestamp;
    }
    /**
     * @param
     * custscript_folder_path -  Actual Path not the Folder Id (Free-Form Text)
     * custscript_file_name - Csv File Name e.g DailySalesReport (Free-Form Text)
     * custscript_save_search - Select the corresponding Save Search (List/Record)
     * 
     */
    function execute() {
        log.debug("START");
         const script = runtime.getCurrentScript();
        try {
            const PATH = script.getParameter({
                name: 'custscript_st_file_export_folder_path'
            });
            const NAME = script.getParameter({
                name: 'custscript_st_file_export_file_name'
            });

            const SAVED_SEARCH_ID = script.getParameter({
                name: 'custscript_st_file_export_save_search'
            });

            if (!PATH || !SAVED_SEARCH_ID || !NAME) {
                throw new Error('Missing required script parameters: PATH, SAVED_SEARCH_ID, or NAME');
            }
            log.debug({
                title: 'Script Parameters',
                details: { 
                    PATH: PATH, 
                    SAVED_SEARCH_ID: SAVED_SEARCH_ID,
                    NAME: NAME
                }
            });
            const TARGET_FILE_PATH = PATH + NAME + getCsvTimeGenerated() + '.csv';
            const searchTask = task.create({
                taskType: task.TaskType.SEARCH
            });
            searchTask.savedSearchId = SAVED_SEARCH_ID;
            searchTask.filePath = TARGET_FILE_PATH;
            const taskId = searchTask.submit();
            log.debug("END");
            log.audit({
                title: 'Saved Search Export Submitted',
                details: JSON.stringify({
                    taskId: taskId,
                    savedSearchId: SAVED_SEARCH_ID,
                    targetFilePath: TARGET_FILE_PATH
                })
            });
        } catch (e) {
            log.error({
                title: 'Search Export Failed',
                details: JSON.stringify({
                    name: e.name,
                    message: e.message,
                    stack: e.stack
                })
            });
            throw e;
        }
    }
    return { execute };
});