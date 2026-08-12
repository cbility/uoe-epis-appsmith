export default {

	//////////////////////////CFIs//////////////////////////////

	//get in progress CFI status for marking fields as required in CFI form
	inProgressCfiStatus: getCfiStatus.data.find(row => row.inprogress)?.cfistatus,

	cfiIsEditable: true,

	//used for storing the current CFI to edit in the CFI modal
	currentCfi: {},

	//controls the tab in the CFI modal	
	cfiTab: "table",

	checkForProjectIdParam() {
		if (appsmith.URL.queryParams.projectId) {
			projects.openProjectDetails(appsmith.URL.queryParams.projectId);
		}
	},

	openProjectDetails(projectId) {
		storeValue("project", { projectid: projectId }).then(() => {
			return Promise.all([selectCfis.run(), getProject.run()]);
		}).then(() => {
			showModal(modal_Cfis.name);
		});
	},


	async submitCfiForm() {

		//cancel operation if form is not valid 
		if (!projects.checkCfiFormIsValid()) {
			return;
		}

		//cancel operation if form is not complete
		if (!projects.checkCfiFormIsComplete()) {
			return;
		}
		//update current CFI with values from the form
		projects.updateCfiFromForm();

		//submit form workflow
		let cfino = projects.currentCfi.cfino;
		//begin transaction
		await BEGIN.run();
		try {
			if (!cfino) {
				//create new CFI
				cfino = await projects.createCfi();
				projects.currentCfi.cfino = cfino;
			} else {
				//update existing CFI
				await projects.updateCfi();
			}
			//delete existing project work, assessment and budget contribution records linked to this cfi
			//delete assessments before work to avoid foreign key constraint errors
			await deleteSelectProjectAssessments.run();
			await deleteSelectProjectWorks.run();
			await deleteSelectContributions.run();

			//create new project work records linked to this cfi
			await projects.createProjectWorks();
			//create new project assessment records linked to this cfi
			await projects.createProjectAssessments();
			//create new budget contribution records linked to this cfi
			await projects.createBudgetContributions();

			await COMMIT.run();
			showAlert("CFI saved successfully", "success");

		} catch (error) {
			await ROLLBACK.run();
			//reset CFI no as creation was rolled back
			projects.currentCfi.cfino = null;
			console.error("Error saving CFI:", error);
			showAlert("Failed to save CFI. Please try again.", "error")
			return;
		}

	},

	//update currentCfi object with entered values on form
	updateCfiFromForm() {
		projects.currentCfi.versionnumber = +versionNumber.text;
		projects.currentCfi.priorityname = select_priority.selectedOptionLabel;
		projects.currentCfi.buildingnumber = (input_buildingNumber.selectedOptionValue === "" ? null : input_buildingNumber.selectedOptionValue);
		projects.currentCfi.buildingname = input_buildingName.selectedOptionLabel;
		projects.currentCfi.projectedstartdate = input_startDate.formattedDate;
		projects.currentCfi.projectedcompletiondate = input_completionDate.formattedDate;
		projects.currentCfi.storagelocation = input_storageLocation.text;
		projects.currentCfi.projectid = appsmith.store.project.projectid;

		//on cfi submission
		if (projects.currentCfi.cfistatusname === projects.inProgressCfiStatus
				&& input_cfiStatus.selectedOptionValue !== projects.inProgressCfiStatus) {
			console.log("Setting submission date to now");
			projects.currentCfi.cfisubmissiondate = new Date(); //set submission date to now
		}
		projects.currentCfi.cfistatusname = input_cfiStatus.selectedOptionValue;
		return projects.currentCfi;
	},

	//update cfi record
	async updateCfi() {
		try {
			await updateCfi.run();

		} catch (error) {
			console.error("Error updating CFI:", error);
			throw error; // Rethrow the error to be caught in the calling function
		}
	},

	//create new cfi record and return the cfi number
	async createCfi() {
		//create new cfi record
		try {
			const newCfi = await createCfi.run();
			const newCfiNo = newCfi[0].cfino;
			console.log("New CFI created with number:", newCfiNo);
			return newCfiNo;
		} catch (error) {
			console.error("Error creating new CFI:", error);
			throw error;    // Rethrow the error to be caught in the calling function
		}
	},

	// Create new project work records linked to specified cfi and update ids in currentCfi object
	async createProjectWorks() {
		console.log("Creating project work records for CFI number:", projects.currentCfi.cfino);
		try {
			projects.currentCfi.projectWork = projects.currentCfi.projectWork.map(work => ({
				...work,
				//set cfi number to correct cfi number
				cfino: projects.currentCfi.cfino,
			}));

			if (projects.currentCfi.projectWork.length > 0) {
				const newProjectWorkIds = await createProjectWork.run();
				// Update the projectworkids in the currentCfi object with the new IDs returned from the database
				projects.currentCfi.projectWork.forEach((work, index) => {
					// update id in project assessments
					const linkedAssessments = projects.currentCfi.projectAssessments.filter(
						assessment => assessment.projectworkid === work.projectworkid
					);
					console.log("Found " + linkedAssessments.length + " linked assessments for project work " + work.projectworkid);
					linkedAssessments.forEach(assessment => {
						console.log("Updating project work id for assessment " + assessment.projectassessmentid + " to " + newProjectWorkIds[index].projectworkid);
						assessment.projectworkid = newProjectWorkIds[index].projectworkid
					});
					//update id in project work
					work.projectworkid = newProjectWorkIds[index].projectworkid;
				});
			}
		} catch (error) {
			console.error("Error creating new project work:", error);
			throw error;    // Rethrow the error to be caught in the calling function
		}
	},

	async createProjectAssessments() {

		//check no project assessments with negative project work id remain.
		projects.currentCfi.projectAssessments.forEach(assessment => {
			if (assessment.projectworkid < 0) {
				throw new Error("Project assessment with negative project work id found. Make sure and create project work and substitute ids before creating project assessments.");
			}
		});

		try {
			// Create new project assessment records
			projects.currentCfi.projectAssessments = projects.currentCfi.projectAssessments.map(assessment => ({
				...assessment,
				//remove ids from new project assessment records so they can be assigned by the database
				projectassessmentid: assessment.projectassessmentid < 0 ? undefined : assessment.projectassessmentid,
			}));

			if (projects.currentCfi.projectAssessments.length > 0) {
				await createProjectAssessment.run();
				// note that new projectassessmentids are not updated in currentCfi object as they are not needed
			}
		} catch (error) {
			console.error("Error creating new project assessment:", error);
			throw error;    // Rethrow the error to be caught in the calling function
		}

	},

	async createBudgetContributions() {
		try {
			projects.currentCfi.budgetContributions = projects.currentCfi.budgetContributions.map(
				//substitute in correct projectworkid. Required for new rows.
				contribution => ({ ...contribution })
			);
			if (projects.currentCfi.budgetContributions.length > 0) {
				await createBudgetContribution.run();
			}
		} catch (error) {
			console.error("Error creating new budget contribution:", error);
			throw error;    // Rethrow the error to be caught in the calling function
		}

	},

	//check CFI has no project work with the same description of work and campus, or assessment for the same project work and emission source
	checkCfiFormIsValid() {
		const projectWorkSet = new Set();

		//check for duplicate work
		const hasDuplicateWork = projects.currentCfi.projectWork.some((workItem) => {
			// Create a unique key for each description + campus combination
			const key = `${workItem.descriptionofwork}-${workItem.campusid}`;
			//console.log(key);
			// Check if this combination already exists
			if (projectWorkSet.has(key)) {
				showAlert("One or more project works have the same Description of Work and Campus. Please fix this to save the CFI.", "error");
				return true;
			}
			projectWorkSet.add(key);
			return false;
		});
		//check for duplicate assessments
		const projectAssessmentSet = new Set();
		const hasDuplicateAssessment = projects.currentCfi.projectAssessments.some((assessment) => {
			// Create a unique key for each project work id + emission source combination
			const key = `${assessment.projectworkid}-${assessment.emissionsourceid}`;
			// Check if this combination already exists
			if (projectAssessmentSet.has(key)) {
				showAlert("One or more project assessments are for the same Project Work and Emission Source. Please fix this to save the CFI.", "error");
				return true;
			}
			projectAssessmentSet.add(key);
			return false;
		});

		return !hasDuplicateWork && !hasDuplicateAssessment;
	},
	//check CFI Form has at least one project work and at least one project assessment per work before submitting
	checkCfiFormIsComplete() {
		// if cfi status is not in progress, skip check
		if (input_cfiStatus.selectedOptionValue !== projects.inProgressCfiStatus) {
			console.log("Checking form is complete")
			const hasProjectWork = projects.currentCfi.projectWork.length > 0
			const allWorkHasassessment = projects.currentCfi.projectWork
			.every(work => projects.currentCfi.projectAssessments
						 .some(assessment => assessment.projectworkid === work.projectworkid));

			if (!hasProjectWork) {
				showAlert(`Please make sure you have entered at least one Project Work or revert the status to  ${projects.inProgressCfiStatus}`, "error")
				return false;
			}

			if (!allWorkHasassessment) {
				showAlert(`Please make sure you have entered at least one Project assessment for each Project Work or revert the status to  ${projects.inProgressCfiStatus}`, "error")
				return false;
			}
		}

		//check all project assessments have filled out calculations
		const allAssessmentsHaveCalculations = projects.currentCfi.projectAssessments
		.every(assessment => assessment.calculatedbaselineltcost != null && assessment.calculatedpostprojectltcost != null &&
					 assessment.calculatedbaselineltghgemissions != null && assessment.calculatedpostprojectltghgemissions != null);
		if (!allAssessmentsHaveCalculations) {
			showAlert("Please make sure all Project Assessments have been calculated before submitting the CFI form", "error")
			return false;
		}
		return true;
	},

	//get records from projectwork, projectassessment and budgetcontribution and fills out currentCfi record
	async hydrateCurrentCfi() {
		try {
			const projectWork = await selectProjectWork.run();
			projects.currentCfi.projectWork = projectWork.map(work => {
				const { totalcost, ...workWithNoExtraFields } = work;
				return {
					...workWithNoExtraFields,
					campus: projects.getCampusDetails(work.campusid),
					workType: projects.getWorkTypeDetails(work.worktypeid)
				}
			})
		} catch (error) {
			showAlert(error.toString() + "\n" + selectProjectWork.data)
		}

		//get project assessments from database
		let projectAssessments;
		try {
			projectAssessments = await selectCfiProjectAssessments.run();
		} catch (error) {
			console.log(error);
			showAlert(error.toString() + "\n" + selectCfiProjectAssessments.data)
		}
		//populate project assessment information
		projects.currentCfi.projectAssessments = await Promise.all(projectAssessments.map(async assessment => ({
			...assessment,
			calculationdate: new Date(assessment.calculationdate) || null, //use null calculation date when calculation is by person
			//reference to relevant project work for fast updating in ui
			projectWork: projects.currentCfi.projectWork.find(work => work.projectworkid === assessment.projectworkid),
			//calculate options for emission factor group and data source based on emission source
			factorGroupOptions: await projects.getFactorGroupOptions(assessment),
			dataSourceOptions: await projects.getDataSourceOptions(assessment)
		})));
		//initialise methodology arrays
		projects.currentCfi.emissionsMethodology = projects.currentCfi.projectAssessments.map(row => ({}));
		console.log("set emissions methodology to");
		console.log(projects.currentCfi.emissionsMethodology);
		projects.currentCfi.costsMethodology = projects.currentCfi.projectAssessments.map(row => ({}))
		//populate budget contribution
		projects.currentCfi.budgetContributions = await selectBudgetContribution.run();
		//dissallow editing submitted CFI
		projects.cfiIsEditable = projects.currentCfi.cfistatusname === projects.inProgressCfiStatus;

		return projects.currentCfi;
	},

	//////////////////////////BUDGET CONTRIBUTIONS/////////////////////

	updateBudgetContributions() {
		const updatedRowIndex = table_budgetContribution.triggeredRowIndex;
		const updatedRow = table_budgetContribution.triggeredRow;
		const rowToUpdate = projects.currentCfi.budgetContributions[updatedRowIndex];
		rowToUpdate.fundingamount = updatedRow.fundingamount;
		rowToUpdate.fundingsourceid = updatedRow.fundingsourceid;
	},

	///////////////////////CFI PROJECT WORK////////////////////////////

	//delete row from project work table
	deleteProjectWork() {
		//only delete if there are no linked project assessments
		if (projects.currentCfi.projectAssessments.some(assessment => assessment.projectworkid === table_projectWork.triggeredRow.projectworkid)) {
			showAlert("Project work deletion failed. Please make sure there are no project assessments linked to this work", "error");
		} else {
			projects.currentCfi.projectWork.splice(table_budgetContribution.triggeredRowIndex, 1)
		}
	},

	//get campus details using campus id
	getCampusDetails(campusid) {
		return getCampus.data.find(campus => +campus.campusid === +campusid);
	},

	//get work type details using work type id
	getWorkTypeDetails(worktypeid) {
		return getWorkType.data.find(worktype => +worktype.worktypeid === +worktypeid);
	},

	//update description of work when user modifies
	updateDescriptionOfWork() {
		const rowToUpdate = projects.currentCfi.projectWork.find(work => work.projectworkid === table_projectWork.triggeredRow.projectworkid);
		rowToUpdate.descriptionofwork = table_projectWork.triggeredRow.descriptionofwork;
	},
	//update campus when user modifies
	updateCampusDetails() {
		const updatedRow = table_projectWork.triggeredRow;
		const rowToUpdate = projects.currentCfi.projectWork.find(work => work.projectworkid === table_projectWork.triggeredRow.projectworkid);
		rowToUpdate.campusid = updatedRow.campusid;
		rowToUpdate.campus = projects.getCampusDetails(table_projectWork.triggeredRow.campusid);
	},
	//update work type when user modifies
	updateWorkTypeDetails() {
		const updatedRow = table_projectWork.triggeredRow;
		const rowToUpdate = projects.currentCfi.projectWork.find(work => work.projectworkid === table_projectWork.triggeredRow.projectworkid);
		rowToUpdate.workType = projects.getWorkTypeDetails(+updatedRow.worktypeid);
		rowToUpdate.worktypeid = +updatedRow.worktypeid;
	},

	//add new row to project work table
	addNewProjectWork() {
		projects.updateCfiFromForm();
		const newRow = table_projectWork.newRow;

		//disallow project work with same campus id and description as existing work. This is also forbidden by db constraint
		if (projects.currentCfi.projectWork.some(existingWork => (
			existingWork.descriptionofwork == newRow.descriptionofwork &&
			existingWork.campusid == newRow.campusid
		))) {
			showAlert("Project work with this Description of Work at this Campus already exists. Please change the Description of Work or the Campus to save.", "error")
			throw new Error("New Work not allowed")
		}

		const newWorkRecord = {
			...newRow,
			projectworkid: projects.getTempProjectWorkId(), //use negative temp id for new project work
			cfino: projects.currentCfi.cfino || null,
			campus: projects.getCampusDetails(newRow.campusid),
			workType: projects.getWorkTypeDetails(newRow.worktypeid),
		}
		projects.currentCfi.projectWork.unshift(newWorkRecord);
		showAlert("New project work added.", "success")
	},

	tempProjectId: -1, //used to generate temporary project ids for new projects
	getTempProjectWorkId() {
		//start from -1 and count down for each new project work
		return projects.tempProjectId--;
	},

	//////////////////////CFI ASSESSMENTS/////////////////////////////////////////////////////////

	//add new row to project assessment table
	async addNewProjectAssessment() {
		projects.updateCfiFromForm();
		//udate current CFI with values from the form to avoid losing current inputs
		projects.updateCfiFromForm();

		const newRow = table_projectAssessment.newRow;
		//console.log(newRow);
		const newAssessmentRecord = {
			...newRow,
			projectassessmentid: null, //use null for new project assessment
			emissionfactordatasourceid: null,
			emissionfactorgroupid: null,
			calculatedbaselineltcost: null,
			calculatedpostprojectltcost: null,
			calculatedbaselineltghgemissions: null,
			calculatedpostprojectltghgemissions: null,
			projectWork: projects.currentCfi.projectWork.find(work => work.projectworkid === newRow.projectworkid),
			factorGroupOptions: await projects.getFactorGroupOptions(newRow),
			dataSourceOptions: [], //await projects.getDataSourceOptions(newRow), can't get data source if group not set
			calculationdate: null,
		}
		projects.currentCfi.projectAssessments.unshift(newAssessmentRecord);
		//add new emissions methodology record
		projects.currentCfi.emissionsMethodology.unshift({});
		projects.currentCfi.costsMethodology.unshift({});
		showAlert("New project assessment added. Please fill out the remaining fields.", "success")
	},

	//reset calculation values when user makes a change to underlying data
	//input is index of current assessment in table
	async resetProjectAssessmentCosts() {

		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		const triggeredRow = table_projectAssessment.triggeredRow;

		console.log("Resetting costs values for row " + triggeredRowIndex);

		//reset baseline and post project costs
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...triggeredRow,
			calculatedbaselineltcost: null,
			calculatedpostprojectltcost: null,
		};

		//reset cost methodology
		projects.currentCfi.costsMethodology[triggeredRowIndex] = {};
	},

	resetProjectAssessmentEmissions() {

		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		const triggeredRow = table_projectAssessment.triggeredRow;

		console.log("Resetting emissions values for row " + triggeredRowIndex);

		//reset baseline and post project emissions
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...triggeredRow,
			calculatedbaselineltghgemissions: null,
			calculatedpostprojectltghgemissions: null,
		};

		//reset emission methodology
		projects.currentCfi.emissionsMethodology[triggeredRowIndex] = {};
	},

	//helper to reset emissions and costs sequentially
	resetEmissionsAndCosts(triggeredRowIndex, triggeredRow) {
		//set triggeredRowIndex if not passed in
		if (triggeredRowIndex == null) {
			triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
			triggeredRow = table_projectAssessment.triggeredRow;
		}

		console.log("Resetting emissions values for row " + triggeredRowIndex);

		//reset baseline and post project emissions
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...triggeredRow,
			calculatedbaselineltghgemissions: null,
			calculatedpostprojectltghgemissions: null,
			calculatedbaselineltcost: null,
			calculatedpostprojectltcost: null
		};

		//reset emission methodology
		projects.currentCfi.emissionsMethodology[triggeredRowIndex] = {};
		//reset cost methodology
		projects.currentCfi.costsMethodology[triggeredRowIndex] = {};

	},

	//reset factor group options and data source options on emission source selection change
	async resetFactorGroupOptions() {
		//reset emissions first to avoid overwriting
		projects.resetProjectAssessmentEmissions()
		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;

		//get row values post reset
		const currentRow = projects.currentCfi.projectAssessments[triggeredRowIndex]

		const factorGroupOptions = await projects.getFactorGroupOptions(currentRow);
		const dataSourceOptions = await projects.getDataSourceOptions(currentRow);

		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...currentRow,
			emissionfactorgroupid: factorGroupOptions.some(option => option.value === currentRow.emissionfactorgroupid) ? currentRow.emissionfactorgroupid : null,
			emissionfactordatasourceid: dataSourceOptions.some(option => option.value === currentRow.emissionfactordatasourceid) ? currentRow.emissionfactordatasourceid : null,
			factorGroupOptions,
			dataSourceOptions
		}
	},

	//reset data source options on factor group change
	async resetDataSourceOptions() {
		console.log("Resetting data source options")
		//reset emissions first to avoid overwriting
		projects.resetProjectAssessmentEmissions()

		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		//console.log(triggeredRowIndex)

		//get row values post reset
		let currentRow = projects.currentCfi.projectAssessments[triggeredRowIndex]

		const dataSourceOptions = await projects.getDataSourceOptions(currentRow);
		console.log("New data source options");
		console.log(dataSourceOptions);
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...currentRow,
			emissionfactordatasourceid: dataSourceOptions.some(option => option.value === currentRow.emissionfactordatasourceid) ? currentRow.emissionfactordatasourceid : null,
			dataSourceOptions
		}
	},


	//reset factor group, data source and cost and emissions on emission source change
	async resetFactorGroupOptionsAndCalculations() {
		//reset emissions and costs first to avoid overwriting
		projects.resetEmissionsAndCosts()
		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;

		//get row values post reset
		const currentRow = projects.currentCfi.projectAssessments[triggeredRowIndex]

		const dataSourceOptions = await projects.getDataSourceOptions(currentRow);
		const factorGroupOptions = await projects.getFactorGroupOptions(currentRow)
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...currentRow,
			emissionfactordatasourceid: dataSourceOptions.some(option => option.value === currentRow.emissionfactordatasourceid) ? currentRow.emissionfactordatasourceid : null,
			emissionfactorgroupid: factorGroupOptions.some(option => option.value === currentRow.emissionfactorgroupid) ? currentRow.emissionfactorgroupid : null,
			dataSourceOptions,
			factorGroupOptions
		}

	},


	//propagate changes from table row to in memory object
	updateAssessmentDetails() {
		const triggeredRow = table_projectAssessment.triggeredRow;
		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		projects.currentCfi.projectAssessments[triggeredRowIndex] = {
			...projects.currentCfi.projectAssessments[triggeredRowIndex],
			...triggeredRow
		}
	},

	//get emission factor data source options for a given assessment
	async getDataSourceOptions(assessment) {
		//get emission factor data sources from database for this emissionsourceid
		const emissionsourceid = assessment.emissionsourceid
		const emissionfactorgroupid = assessment.emissionfactorgroupid;
		if (emissionsourceid == null || emissionfactorgroupid == null) {
			showAlert("Could not get data source options. Missing emissionsourceid or emissionfactorgroupid in assessment", "error");
			return [];
		}
		console.log("getting data source options for emission source " + emissionsourceid + " and group " + emissionfactorgroupid)
		const emissionFactorDataSources = await selectFactorDataSources.run({ emissionsourceid, emissionfactorgroupid })
		.catch(error => {
			showAlert("Failed to fetch emission factor data sources. Please try again.", "error");
			throw new Error("Error fetching emission factor data sources:", error);
		});
		const options = emissionFactorDataSources.map(row => ({
			value: row.emissionfactordatasourceid,
			label: row.datasourcename
		}));
		return options;
	},

	//get emission factor group options for a given assessment
	async getFactorGroupOptions(assessment) {
		const emissionsourceid = assessment.emissionsourceid;
		//get emission factor groups from database for this emissionsourceid
		const emissionFactorGroups = await selectEmissionFactorGroups.run({ emissionsourceid })
		.catch(error => {
			console.error("Error fetching emission factor groups:", error);
			showAlert("Failed to fetch emission factor groups. Please try again.", "error");
		});
		const options = emissionFactorGroups.map(row => ({
			value: row.emissionfactorgroupid,
			label: row.emissionfactorgroupname
		}));
		return options;
	},

	/////////////////////////CFI ASSESSMENT METHODOLOGY////////////////////////////

	//calculate baseline and post project emissions values and emissionMethodology for particular CFI project assessment
	//argument is index of assessment row
	async calcAssessmentEmissionMethod(assessmentRowIndex) {

		//update current CFI with values from the form
		projects.updateCfiFromForm()
		if (!projects.currentCfi.projectedcompletiondate) {
			showAlert("Please set the projected completion date before calculating emissions.", "error");
			throw new Error("Completion date not set");
		}

		//set assessment index if not passed in
		if (assessmentRowIndex == null) {
			assessmentRowIndex = table_projectAssessment.triggeredRowIndex;
		}

		//find stored values for this assessment
		const assessment = projects.currentCfi.projectAssessments[assessmentRowIndex];
		if (!assessment) {
			console.error('Project assessment not found for table row index ' + assessmentRowIndex);
			return;
		}
		//skip assessment if calculation is not by system
		if (assessment.emissionscalculatedbyemployeeid !== -1) {
			console.log("Skipping emission methodology for assessment index " + assessmentRowIndex + " as it was not calculated by the system");
			return;
		} else {
			console.log("Calculating emissions methodology for assessment index " + assessmentRowIndex);
		}

		//skip assessment if methodology already populated
		const methodology = projects.currentCfi.emissionsMethodology[assessmentRowIndex];
		if (methodology.result !== undefined) {
			console.log("Emission methodology already set for assessment index " + assessmentRowIndex);
			return;
		}
		//initialise activity methodology array
		methodology.emissionActivityMethodology = [];
		//initialise result values
		methodology.result = {
			postProjectLifeTimeEmissions: 0,
			baselineLifeTimeEmissions: 0
		}

		//calculate methodology
		try {
			const startDate = new Date(projects.currentCfi.projectedcompletiondate);
			const endDate = utility.addFractionalYears(startDate, assessment.projectWork.workType.persistencefactor);
			const startYear = startDate.getFullYear();
			const endYear = endDate.getFullYear();

			//get emission activities that exist for this emission source, emission factor group, emission factor data source, campus and last updated date
			const emissionActivities = await selectEmissionActivities.run({ emissionsourceid: assessment.emissionsourceid, campusid: assessment.campusid, lastupdateddate: assessment.calculationdate, emissionfactordatasourceid: assessment.emissionfactordatasourceid, emissionfactorgroupid: assessment.emissionfactorgroupid })
			.catch(error => {
				console.error("Error fetching emission activities:", error);
				throw error;
			});

			if (!emissionActivities || emissionActivities.length === 0) {
				throw new Error("No emission activities retrieved for assessment index" + assessmentRowIndex + ". Are the data source and factor group set to valid values?");
			}

			//loop through emission activities for this data source and factor group, calculating total lifetime emissions for each activity
			for (const [index, activity] of emissionActivities.entries()) {
				const emissionactivityid = activity.emissionactivityid;
				// Store activity information for display
				const activityInfo = getEmissionActivities.data.find(activityInfo => activityInfo.emissionactivityid === emissionactivityid);
				if (!activityInfo) throw new Error("No activity information found for emission activity ID " + emissionactivityid + ". Is the getEmissionActivities query running on page load?");

				//get emission factors from database for selected data source, emission activity and emission source, excluding those with a last updated date 
				// greater than the calculation date and falling back to a value for an unspecified campus if no value for the current campus exists in a given year
				const emissionFactors = await selectEmissionFactors.run({ emissionsourceid: assessment.emissionsourceid, campusid: assessment.campusid, lastupdateddate: assessment.calculationdate, emissionfactordatasourceid: assessment.emissionfactordatasourceid, emissionactivityid })
				.catch(error => {
					console.error("Error fetching emission factors:", error);
					throw error;
				})

				// initialise the methodology for this activity
				const activityMethodology = {
					data: [],
					result: {
						index,
						emissionActivity: activityInfo.emissionactivityname,
						baselineLifeTimeEmissions: 0,
						postProjectLifeTimeEmissions: 0,
						emissionFactors: emissionFactors.map(factor => ({
							year: factor.year,
							co2eemissionfactor: factor.co2eemissionfactor
						})),
					}
				};

				if (!emissionFactors || emissionFactors.length === 0) {
					throw new Error("No emission factors returned for assessment " + assessment.projectassessmentid + " and emission activity " + activityInfo.emissionactivityname);
				}

				//loop though years from expected completion date over persistence factor, calculating emissions in each year, saving value to data array and incrementing result
				for (let year = startYear; year <= endYear; year++) {
					try {
						//get consumption in year
						let baselineConsumption = assessment.baselinedemandperannum;
						let postProjectConsumption = assessment.postprojectdemandperannum;

						//Adjust for incomplete start and end years
						if (year === startYear) {
							if (isNaN(startDate.getTime())) {
								throw new Error("Invalid startDate provided for year fraction calculation.");
							}
							const yearFraction = utility.getYearFractionRemaining(startDate);
							baselineConsumption = baselineConsumption * yearFraction;
							postProjectConsumption = postProjectConsumption * yearFraction;
						}
						if (year === endYear) {
							if (isNaN(endDate.getTime())) {
								throw new Error("Invalid endDate provided for year fraction calculation.");
							}
							const yearFraction = utility.getYearFractionPassed(endDate);
							baselineConsumption = baselineConsumption * yearFraction;
							postProjectConsumption = postProjectConsumption * yearFraction;
						}

						//search for emission factor for this year
						let emissionFactor = emissionFactors.find(factor => factor.year == year)?.co2eemissionfactor;
						let emissionFactorMethod;

						//if emission factor not defined for this year then project using linear regression of known factors
						if (!emissionFactor) {
							//project emission factor
							emissionFactor = utility.emFactorLinearRegression(emissionFactors, year);
							console.log("Emission factor not found for year " + year + ". Projected as " + emissionFactor + " using linear regression of " + emissionFactors.length + " known factors.");

							emissionFactorMethod = "Linear Regression";
						} else {
							console.log("Emission factor found for year " + year + ": " + emissionFactor);
							emissionFactorMethod = "Quoted Value";
						}

						// Calculate emissions for this year
						const baselineEmissions = baselineConsumption * emissionFactor;
						const postProjectEmissions = postProjectConsumption * emissionFactor;

						//add year to data array for display in methodology
						activityMethodology.data.push({
							year,
							emissionFactor,
							emissionFactorMethod,
							baselineConsumption,
							baselineEmissions,
							postProjectConsumption,
							postProjectEmissions
						});

						//Increment total emissions for this activity
						activityMethodology.result.baselineLifeTimeEmissions += baselineEmissions;
						activityMethodology.result.postProjectLifeTimeEmissions += postProjectEmissions;


					} catch (error) {
						showAlert("Error calculating emissions in " + year + " for assessment " + assessment.projectassessmentid + ": " + error, "error");
						throw error;
					}
				}
				//add emission activity result and data to methodology array
				methodology.emissionActivityMethodology.push(activityMethodology);

				//increment total emissions for this assessment methodology
				methodology.result.baselineLifeTimeEmissions += activityMethodology.result.baselineLifeTimeEmissions;
				methodology.result.postProjectLifeTimeEmissions += activityMethodology.result.postProjectLifeTimeEmissions;

			}
		} catch (error) {
			showAlert(error, "error");
			throw error;
		}
	},

	//calculate baseline and post project cost values and costMethodology for particular CFI project assessment
	async calcAssessmentCostMethod(assessmentRowIndex) {

		//update current CFI with values from the form
		projects.updateCfiFromForm()
		if (!projects.currentCfi.projectedcompletiondate) {
			showAlert("Please set the projected completion date before calculating emissions.", "error");
			throw new Error("Completion date not set");
		}

		//set assessment index if not passed in
		if (assessmentRowIndex == null) {
			assessmentRowIndex = table_projectAssessment.triggeredRowIndex;
		}

		//find stored values for this assessment
		const assessment = projects.currentCfi.projectAssessments[assessmentRowIndex];
		if (!assessment) {
			console.error('Project assessment not found for table row index ' + assessmentRowIndex);
			return;
		}
		//skip assessment if calculation is not by system
		if (assessment.costcalculatedbyemployeeid !== -1) {
			console.log("Skipping cost methodology calculation for assessment index " + assessmentRowIndex + " as it was not calculated by the system");
			return;
		}

		//skip assessment if methodology already populated
		const methodology = projects.currentCfi.costsMethodology[assessmentRowIndex];
		if (methodology.result !== undefined) {
			console.log("Cost methodology already set for assessment index " + assessmentRowIndex + ". Skipping calculation.");
			console.log(methodology.result);
			return;
		}

		console.log("Calculating costs for assessment index " + assessmentRowIndex);
		//intialise cost methodology
		methodology.result = {
			baselineLifeTimeCost: 0,
			postProjectLifeTimeCost: 0
		};
		methodology.data = [];

		//calculate methodology
		try {
			const startDate = new Date(projects.currentCfi.projectedcompletiondate);
			console.log("Start date is " + startDate);
			const endDate = utility.addFractionalYears(startDate, assessment.projectWork.workType.persistencefactor);
			const startYear = startDate.getFullYear();
			const endYear = endDate.getFullYear();

			//get utility costs from database, excluding those with a last updated date greater than the calculation date and 
			// falling back to a value for an unspecified campus if no value for the current campus exists in a given year
			const utilityCosts = await selectUtilityCosts.run({ emissionsourceid: assessment.emissionsourceid, campusid: assessment.campusid, lastupdateddate: assessment.calculationdate })
			.catch(error => {
				console.error("Error fetching utility costs:", error);
				showAlert("Failed to fetch utility costs. Please try again.", "error");
			})
			if (utilityCosts.length == 0) throw new Error("No utility costs returned for assessment " + assessment.projectassessmentid);

			//find and store latest utility cost to use in projections
			const latestUtilityCost = utilityCosts.at(-1);
			if (!latestUtilityCost) {
				throw new Error("No latest utility cost available for assessment " + assessment.projectassessmentid + ". " + utilityCosts.length + " costs found in total.");
			}
			//store latest cost for display to user
			methodology.result.latestUtilityCost = latestUtilityCost;

			//find and store cost change projection rate to use in projections
			const costChangePercentage = getEmissionSource.data.find(row => row.emissionsourceid === assessment.emissionsourceid)?.unitcostchangepercentageperannum;
			if (costChangePercentage === undefined) {
				throw new Error("Cost change percentage not found for emission source ID " + assessment.emissionsourceid + ". Is the getEmissionSource query running on page load?");
			}
			//store cost change percentage for display to user
			methodology.result.costChangePercentage = costChangePercentage;

			//loop though years from expected completion date over persistence factor and calcualte cost in each year
			console.log("Starting loop from " + startYear + " to " + endYear)
			for (let year = startYear; year <= endYear; year++) {
				try {
					let baselineConsumption = assessment.baselinedemandperannum;
					let postProjectConsumption = assessment.postprojectdemandperannum;
					let netUnitCost = utilityCosts.find(cost => cost.year === year)?.netunitcost;
					let unitCostMethod = null
					//if unit cost not defined for this year then project using last known year and set inflation rate
					if (!netUnitCost) {
						//project utility rate
						const lastKnownCost = latestUtilityCost.netunitcost;
						const yearsPast = year - latestUtilityCost.year;
						netUnitCost = lastKnownCost * Math.pow(1 + Number(costChangePercentage), yearsPast);
						unitCostMethod = "Projection";
					} else {
						unitCostMethod = "Measurement";
					}
					//adjust for partial years at start and end of period
					if (year === startYear) {
						const yearFraction = utility.getYearFractionRemaining(startDate);
						baselineConsumption = baselineConsumption * yearFraction;
						postProjectConsumption = postProjectConsumption * yearFraction;
					}
					if (year === endYear) {
						const yearFraction = utility.getYearFractionPassed(endDate);
						baselineConsumption = baselineConsumption * yearFraction;
						postProjectConsumption = postProjectConsumption * yearFraction;
					}
					const baselineCost = baselineConsumption * netUnitCost;
					const postProjectCost = postProjectConsumption * netUnitCost;

					//increment total cost
					methodology.result.baselineLifeTimeCost += baselineCost;
					methodology.result.postProjectLifeTimeCost += postProjectCost;
					//add methodology row to data
					console.log("pushing data for year " + year)
					methodology.data.push({
						year,
						netUnitCost,
						unitCostMethod,
						baselineConsumption,
						baselineCost,
						postProjectConsumption,
						postProjectCost
					});

				} catch (error) {
					showAlert("Error processing costs for " + year + " in assessment " + assessment.projectassessmentid + ": " + error, "error");
				}
			}
		} catch (error) {
			console.error("Error in calcAssessmentCostMethod:", error.message);
			throw error; // Rethrow the error to ensure it is handled by the caller
		}
		//explicitly set object
		projects.currentCfi.costsMethodology[assessmentRowIndex] = methodology;
	},

	//recalculate methodologies - to be used on assessment row selection. This is here to manage calculation of methodologies on demand
	async recalculateMethodology() {
		//recalculate emission and cost methodology for selected assessment
		//this will only recalculate if not already calculated and if calculation is by system
		const assessment = projects.currentCfi.projectAssessments[table_projectAssessment.selectedRowIndex]
		console.log("Recalculating methodology for row " + table_projectAssessment.selectedRowIndex);

		//only recalculate methodology if there is a calculated value in place
		if (assessment.calculatedbaselineltghgemissions !== null) {
			await projects.calcAssessmentEmissionMethod(table_projectAssessment.selectedRowIndex);
		} else {
			console.log("Skipping emissions methodology recalculation because there is no calculation")
		}

		if (assessment.calculatedbaselineltcost !== null) {
			await projects.calcAssessmentCostMethod(table_projectAssessment.selectedRowIndex);
		} else {
			console.log("Skipping costs methodology recalculation because there is no calculation")
		}


	},

	///////////////////////////CFI ASSESSMENT COSTS AND EMISSIONS//////////////////////

	//recalculate costs and emissions for a CFI assessment, if required
	async recalculateCfi() {
		const triggeredRowIndex = table_projectAssessment.triggeredRowIndex;

		const assessment = projects.currentCfi.projectAssessments[triggeredRowIndex];
		if (!assessment) {
			showAlert("No matching project assessment found for table row index when recalculating cfi " + triggeredRowIndex, "error");
			return;
		}
		//reset date to use latest figures in calculation
		assessment.calculationdate = new Date();
		//only calculate costs if costs calculator is set to system
		if (assessment.costcalculatedbyemployeeid === -1) {
			await projects.recalculateCfiCosts(triggeredRowIndex);
		} else {
			console.log("Skipping cost recalculation as cost is not set to be calculated by system")
		}
		//only calculate emissions if emissions calculator is set to system
		if (assessment.emissionscalculatedbyemployeeid === -1) {
			await projects.recalculateCfiEmissions(triggeredRowIndex);
		} else {
			console.log("Skipping emissions recalculation as emissions are not set to be calculated by system")
		}
	},

	//recalculate CFI costs and methodology for a single project assessment from input values
	async recalculateCfiCosts(triggeredRowIndex) {
		//allow triggered index to be passed in when chaining several actions on one trigger
		if (triggeredRowIndex == null) {
			triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		}
		const assessment = projects.currentCfi.projectAssessments[triggeredRowIndex];
		if (!assessment) {
			throw new Error("No matching project assessment found when recalculating costs for table row index " + triggeredRowIndex, "error");
		}

		//make sure row is flagged as system calculated
		assessment.costcalculatedbyemployeeid = -1;

		//calculate cost methodology for this project assessment
		await projects.calcAssessmentCostMethod(triggeredRowIndex);

		const methodology = projects.currentCfi.costsMethodology[triggeredRowIndex];

		//save result 
		assessment.calculatedbaselineltcost = methodology.result.baselineLifeTimeCost;
		assessment.calculatedpostprojectltcost = methodology.result.postProjectLifeTimeCost;

		showAlert("Project Assessment Costs recalculated", "success");
	},

	//recalculate CFI emissions and methodology for a single project assessment from input values
	async recalculateCfiEmissions(triggeredRowIndex) {
		//allow triggered index to be passed in when chaining several actions on one trigger
		if (triggeredRowIndex == null) {
			triggeredRowIndex = table_projectAssessment.triggeredRowIndex;
		}

		const assessment = projects.currentCfi.projectAssessments[triggeredRowIndex];

		if (!assessment) {
			throw new Error("No matching project assessment found when recalculating emissions for table row index " + triggeredRowIndex, "error");
		}

		//make sure row is flagged as system calculated
		assessment.emissionscalculatedbyemployeeid = -1;

		//calculate emission methodology for this project assessment
		await projects.calcAssessmentEmissionMethod(triggeredRowIndex);

		const methodology = projects.currentCfi.emissionsMethodology[triggeredRowIndex];

		//save result
		assessment.calculatedbaselineltghgemissions = methodology.result.baselineLifeTimeEmissions;
		assessment.calculatedpostprojectltghgemissions = methodology.result.postProjectLifeTimeEmissions;

		showAlert("Project Assessment Emissions recalculated", "success");
	},

	/////////////////////////////////PROJECTS/////////////////////////////

	//check if new project requires internal details
	newProjectIsInternal: (form_insertNewProject.formData.internalstatusname ?? "") !== "" || (form_insertNewProject.formData.internalriskstatusname ?? "") !== "" || (form_insertNewProject.formData.internalriskdescription ?? "") !== "" || (form_insertNewProject.formData.internalprojectmanager ?? "") !== "" || (form_insertNewProject.formData.projectcode == null && form_insertNewProject.formData.myprojectid == null),


	async updateProject() {
		try {
			await BEGIN.run();
			await updateProject.run();
			if (form_projectUpdate.sourceData.internaldetailsid != null) {
				await updateInternalDetails.run()
			}
			await COMMIT.run();
			showAlert("Project Updated", "success")
			await selectProjects.run();
		} catch (error) {
			showAlert(error.message, "error");
			await ROLLBACK.run()
		}
	},

	async insertInternalProject() {
		try {
			await BEGIN.run();
			const newProjectDetails = await insertInternalProject.run();
			const newProjectid = newProjectDetails[0].projectid
			console.log("new project id " + newProjectid);
			await insertInternalDetails.run({ projectid: newProjectid });
			await COMMIT.run();
			showAlert("Project Inserted", "success");
		} catch (error) {
			await ROLLBACK.run()
			throw error
		}
	},
	async insertExternalProject() {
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
	async insertProject() {
		if (form_insertNewProject.formData.isinternal) {
			await projects.insertInternalProject();
		} else {
			await projects.insertExternalProject();
		}
	},
	getCFICount(projectId) {
		return getCfiCount.data.find(row => row.projectid === projectId)?.count ?? 0;
	}
}

