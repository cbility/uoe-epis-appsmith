export default {
	checkFormNotUpdated () {
		const formData = update_form.formData;
		const sourceData = update_form.sourceData;
		for (const key of Object.keys(formData)) {
			if (sourceData[key] === formData[key]) {
				continue;
			} else {
				const err = `CFI form has been updated - ${key} no longer matches. Please either save or reset the form.`;
				showAlert(err, "error");
				throw new Error(err);
			}
		}
	},
	async updateProject () {
		// begin transaction
		await BEGIN.run();
		try {
			// update internal details
			await Update_InternalDetails.run(); // gets data directly from form
			// update project details
			await Update_Project.run(); // gets data directly from form
			// commit
			await COMMIT.run();
			// display success message
			showAlert("Updated project " + data_table.selectedRow.project_code, "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
		}
	},
	
	async insertInternalProject () {
		// begin transaction
		await BEGIN.run();
		try {
			// create project
			const response = await Insert_Internal_Project.run(); // gets data directly from form
			console.log(response);
			const projectId = response[0].project_id;
			// insert internal details
			await Insert_InternalDetails.run({projectId}); // gets data directly from form
			// commit
			await COMMIT.run();
			// display success message
			showAlert("Inserted project " + Insert_Form.formData.project_code, "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
			throw err; //rethrow so promise rejects
		}
	},
	
		async deleteProject () {
		// begin transaction
		await BEGIN.run();
		try {
			// delete internal details
			await Delete_InternalDetails.run(); // gets id directly from table
			// delete project
			await Delete_Project.run(); // gets id directly from table
			// commit
			await COMMIT.run();
			// display success message
			showAlert("Deleted project " + data_table.selectedRow.project_code, "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
			throw err; //rethrow so promise rejects
		}
	}
}