export default {
	legacy_projects_filtered_out: false,
	matchedProject: null,
	compareProjects() {
		const myProject = this.matchedProject;
		const epis = data_table.triggeredRow;
		const fields = [{
			Field: "Project Name",
			"EPIS": epis.project_name,
			"myProject": myProject.project_name
		}, {
			Field: "Project Status",
			"EPIS": epis.energy_status,
			"myProject": myProject.riba_stage
		}];
		return fields;
	},
	findMyProjectRow(projectCode) {
		const projectRow = projects.myProjectCore.find(row => row.project_code == projectCode);
		if (!projectRow) {
			showAlert("No project found in myProject for project code '" + projectCode + "'. myProject data was last synced at " + projects.myProjectCore[0].data_export_datetime.split(".")[0] +". Please double check the project code - or try again later.", "error")
			throw new Error("No match on myProject");
		}
		showAlert("Project found: " + projectRow.project_name, "success")
		this.matchedProject = projectRow;
	},
	async migrateProject() {
		try {
			await Migrate_Project.run();
			showAlert("Project successfully migrated. Costs and timelines will now be managed via myProject.", "success");
			await projects.setProjects();
			closeModal(Modal_Migrate.name);
			Input_ProjectCode.setValue("");
			this.matchedProject = null;
		} catch (err) {
			showAlert(err.message, "error");
			throw err;
		}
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
			await projects.setProjects();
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