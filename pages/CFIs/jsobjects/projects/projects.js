export default {
	newProjectIsInternal:( form_insertNewCFI.formData.internalstatusname ?? "") !== "" || (form_insertNewCFI.formData.internalriskstatusname ?? "") !== "" || (form_insertNewCFI.formData.internalriskdescription ?? "") !== "" || (form_insertNewCFI.formData.internalprojectmanager ?? "") !== "" || (form_insertNewCFI.formData.projectcode == null && form_insertNewCFI.formData.myprojectid == null),

	async updateProject () {
		try {
			await BEGIN.run();
			await updateProject.run();
			if (table_cfis.updatedRow.isinternal) await updateInternalDetails.run();
			await COMMIT.run();
		} catch (error) {
			showAlert(error.message, "error");
			await ROLLBACK.run()
		}
	},
	async insertInternalProject () {
		try {
			await BEGIN.run();
			const result = await insertInternalDetails.run();
			const internalDetailsId = await result[0].internaldetailsid
			await insertInternalProject.run({internaldetailsid: internalDetailsId});
			await COMMIT.run();
			showAlert("Project Inserted", "success");
		} catch (error) {

			await ROLLBACK.run()
		}
	},
	async insertExternalProject () {
		try {
			await BEGIN.run();
			await insertExternalProject.run();
			await COMMIT.run();
			showAlert("Project Inserted", "success");
		} catch (error) {
			showAlert(error.message, "error");
			await ROLLBACK.run()
		}
	},
	async insertProject () {
		if (form_insertNewCFI.formData.isinternal) {
			await projects.insertInternalProject();
		} else {
			await projects.insertExternalProject();
		}
	},
	async test () {
		showAlert("test", "success");
	}
}