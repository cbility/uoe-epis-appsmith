export default {
	assessmentEstimates: {},
	annualBaselineDemandGraph: [],
	annualPostprojectDemandGraph: [],
	annualDemandSavingsGraph: [],

	async createProjectAssessment() {
		// creates assessment and redirects to edit page
		try {
			await BEGIN.run();
			const newAssessment = await Insert_ProjectAssessment.run();
			showAlert("Project Assessment created. Redirecting...", "success")
			storeValue("projectAssessment", newAssessment);
			//navigateTo("CFI Details");
			await COMMIT.run()
		} catch (err) {
			showAlert("Encountered error creating and returning to CFI details: " + err.message + "\nRolling back changes...", "error");
			await ROLLBACK.run();
		}
	},
	async loadAssessmentEstimates() {
		const assessment = await Select_ProjectAssessment.run();
		this.assessmentEstimates = assessment[0];
	},
	checkProjectedCompletionDate() {
		if (appsmith.store.projectedCompletion == null) {
			showAlert("The Projected Completion date is not yet set for this project. This means automatic calculation of costs and GHG emissions cannot proceed. To use automatic calculation, please go back and set the completion date first.", "warning");
		}
	},

	_calculateAnnualDemandSavings(startDate, persistenceFactor, annualDemand) {
		if (!(startDate instanceof Date)) throw new Error("startDate must be a date");
		if (typeof persistenceFactor !== "number") throw new Error("persistenceFactor must be a number");
		if (typeof annualDemand !== "number") throw new Error("annualDemand must be a number");

		const msPerDay = 86400000;
		const durationDays = Math.floor(persistenceFactor * 365.25);
		const startMs = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
		const endMs = startMs + durationDays * msPerDay;
		const dailyDemand = annualDemand / 365.25;
		const result = [];

		// Determine academic year start year (Aug 1)
		let ayYear = startDate.getUTCFullYear();
		if (startDate.getUTCMonth() < 7) ayYear--;

		while (true) {
			const ayStartMs = Date.UTC(ayYear, 7, 1); // Aug 1
			const ayEndMs = Date.UTC(ayYear + 1, 7, 1); // Next Aug 1
			if (ayStartMs >= endMs) break;

			const overlapStart = Math.max(startMs, ayStartMs);
			const overlapEnd = Math.min(endMs, ayEndMs);

			if (overlapEnd > overlapStart) {
				const days = (overlapEnd - overlapStart) / msPerDay;
				const yy = (ayYear + 1).toString().slice(-2);
				result.push({ x: `${ayYear}/${yy}`, y: days * dailyDemand });
			}
			ayYear++;
		}
		return result;
	},

	generateAnnualDemandSavingsGraph() {
		if (appsmith.store.projectedCompletion == null) throw new Error("projectedCompletion is not set");

		const savingsStart = new Date(appsmith.store.projectedCompletion)
		const persistenceFactor = appsmith.store.projectAssessment.persistence_factor
		const baselineDemand = Form_CreateProjectAssessment.formData.baseline_demand_per_annum
		const postprojectDemand = Form_CreateProjectAssessment.formData.post_project_demand_per_annum

		if (baselineDemand == null) throw new Error("baseline_demand_per_annum is not set");
		if (persistenceFactor == null) throw new Error("persistenceFactor is not set");

		this.annualBaselineDemandGraph = this._calculateAnnualDemandSavings(savingsStart, persistenceFactor, baselineDemand)
		this.annualPostprojectDemandGraph = this._calculateAnnualDemandSavings(savingsStart, persistenceFactor, postprojectDemand)
		this.annualDemandSavingsGraph = this.annualBaselineDemandGraph.map((baselineRow, index) => {
			const postProjectRow = this.annualPostprojectDemandGraph[index]
			return {x: baselineRow.x, y: baselineRow.y - postProjectRow.y}
		});
	},

	safeCalculateFigures() {
		if (Form_CreateEstimates.formData.manual_calculation) {
			// if calculation is marked as manual then confirm before overwriting
			showModal(Modal_ConfirmCalculate.name);
		} else {
			// if calculation is already not marked as manual then safe to overwrite
			this.calculateFigures();
		}
	},
	calculateFigures() {
		showAlert("Automatic calculation of lifetime costs and savings has not been launched yet, pending decision on average costs methodology.", "error")
		throw new Error("Not Implemented");

		const newFormData = {
			manual_calculation: false,
			stated_baseline_lt_cost: 0,
			stated_baseline_lt_ghg_emissions: 0,
			stated_post_project_lt_cost: 0,
			stated_post_project_lt_ghg_emissions: 0			
		}

		this.assessmentEstimates = newFormData;

		// Form_UpdateEstimates.setSourceData({...newFormData});

		showAlert("Costs and Emissions recalculated", "success");
	},
	async updateProjectAssessment () {
		try{
			await Update_ProjectAssessment.run(); // gets data directly from forms
			showAlert("Updated project assessment", "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Error updating project assessment...', "error");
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