export default {
	legacy_projects_filtered_out: false,
	async migrateProject() {
		const projectCode = Input_ProjectCode.text;
		const projectId = Input_MyProjectID.text;
		const myProjectRow = projects.myProjectCore.find(row => row.project_code == projectCode);
		//check match found
		if (!myProjectRow) {
			showAlert("No project found in myProject for project code " + projectCode + ". myProject data was last synced at " + projects.myProjectCore[0].data_export_datetime +". Please double check the project code - or try again later.", "error")
			throw new Error("No match on myProject");
		}
		// check ID matches
		if (projectId != myProjectRow.project_id) {
			showAlert("The myProject ID for the project with code " + projectCode + " is "+ myProjectRow.project_id  + ". Please ensure you havae entered the correct project code and project ID.", "error")
			throw new Error("Incorrect ID");
		}
		await Migrate_Project.run();
	},
	async loadProjects() {
		// runs on page load - fixes issue where the auto-population of the project multi select from url parameters does not cause the project select query to filter
		await Select_Project.run()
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