export default {
		//get in progress CFI status for marking fields as required in CFI form
	inProgressCfiStatus: getCfiStatus.data.find(row => row.inprogress)?.cfistatus,
	
	//check CFI Form has at least one project work and at least one project assesment per work before submitting
	checkCfiFormIsComplete () {
		const hasProjectWork = form_cfiDetails.formData.projectWork.length > 0
		const allWorkHasAssesment = Math.min(form_cfiDetails.formData.projectWork.map(work=> work.projectAssesment.length)) > 0;
		if (!hasProjectWork) {
			showAlert(`Please make sure you have entered at least one Project Work or revert the status to  ${projects.inProgressCfiStatus}`, "error")
			return false;
		}
		if (!allWorkHasAssesment) {
			showAlert(`Please make sure you have entered at least one Project Assesment in each Project Work or revert the status to  ${projects.inProgressCfiStatus}`, "error")
			return false;
		}
		return true;
	},
	
	async submitCfiForm () {
		if (form_cfiDetails.formData.cfistatusname !== projects.inProgressCfiStatus || projects.checkCfiFormIsComplete()) {
			//TODO: submit form workflow
		}
	},
	
	currentCfi : {}, //used for storing the current to edit in the CFI modal
	getDefaultCfi () { //used for setting default CFI values
		//add one to highest version number in current CFIs for this project
		const nextVersionNumber = Math.max(selectCfis.data.map(cfi => cfi.versionnumber)) + 1;
		return {
			versionnumber: nextVersionNumber
		}
	},
	getCurrentCfi () { //allows validation and manipulation of json form elements
		const cfi = projects.currentCfi;
		
		
	},
	cfiTab: "table", //controls the tab in the CFI modal

	async hydrateCurrentCfi() {
		//gets records from projectwork, projectassesment and budgetcontribution and fills out currentCfi record
		try {
			projects.currentCfi.projectWork =  await selectProjectWork.run();
		} catch (error) {
			showAlert(error + "\n" + selectProjectWork.data)
		}

		try {
			const projectAssesments = await Promise.all(
				projects.currentCfi.projectWork.map(
					projectWork => {
						const projectWorkId = projectWork.projectworkid;
						return selectProjectAssesment.run({projectWorkId});
					}))
			projects.currentCfi.projectWork = projects.currentCfi.projectWork.map((projectWork, projectWorkIndex) => {
				return {...projectWork, projectAssesment: projectAssesments[projectWorkIndex]}
			})
			await selectProjectAssesment.run();
		} catch (error) {
			showAlert(error);
		}
return projects.currentCfi;
	},

	newProjectIsInternal:( form_insertNewProject.formData.internalstatusname ?? "") !== "" || (form_insertNewProject.formData.internalriskstatusname ?? "") !== "" || (form_insertNewProject.formData.internalriskdescription ?? "") !== "" || (form_insertNewProject.formData.internalprojectmanager ?? "") !== "" || (form_insertNewProject.formData.projectcode == null && form_insertNewProject.formData.myprojectid == null),

	async updateProject () {
		try {
			await BEGIN.run();
			await updateProject.run();
			if (table_projects.updatedRow.isinternal) await updateInternalDetails.run();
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
		if (form_insertNewProject.formData.isinternal) {
			await projects.insertInternalProject();
		} else {
			await projects.insertExternalProject();
		}
	},
	getCFICount (projectId) {
		return getCfiCount.data.find(row => row.projectid === projectId)?.count ?? 0;
	}
}