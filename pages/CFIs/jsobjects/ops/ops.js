export default {
	legacy_projects_filtered_out: false,
	async loadCFIs() {
		// Manually run this query on page load so that it picks up the defaults from URL parameters
		await Select_CFIs.run();
	},
	_escape_string_fields(obj) {
		if (typeof obj !== "object") throw new Error("obj has type " + typeof obj + " - this function requires an object or array");
		function _escape(_obj) {
			var escaped_obj = {};
			for (const key in _obj) {
				if (typeof _obj[key] == "string") {
					escaped_obj[key] = "'" + _obj[key].replace(/'/g, "''") + "'";
				} else {
					escaped_obj[key] = _obj[key];
				}
			}
			return escaped_obj;
		}
		if (Array.isArray(obj)) {
			return obj.map((row, index) => {
				if (typeof row === "object") {
					return _escape(row, index);
				} else {
					throw new Error("Cannot sanitise array: " + row + " at index " + index + " is not an object.")
				}
			});
		} else if (typeof obj === "object") {
			return _escape(obj);
		} else {
			throw new Error("Cannot sanitise object: " + obj + " is not an object.")
		}
	},
	async deleteCFI() {
		try {
			await Delete_CFI.run();
			closeModal(Delete_Modal.name);
			await Select_CFIs.run();
			showAlert("CFI successfully deleted", "success");
			Input_Delete.setValue("");
		} catch (err) {
			showAlert(err.message, "error");
			throw err;
		}

	},
	async cloneCFI() {
		const sourceCfiNo = data_table.triggeredRow.cfi_no;

		const draftProjectCFIs = await Select_DraftProjectCFIs.run();
		if (draftProjectCFIs.length > 0) {
			showAlert("A draft CFI already exists for " + data_table.triggeredRow.project_text + ". Please edit that CFI instead.", "error");
			return false;
		}
		try {
			const rows = await CloneAll_CFI.run({
				source_cfi_no: sourceCfiNo
			});
			const newCfiNo = rows[0].cfi_no;
			const newCFIRows = await Reselect_CFI.run({cfi_no: newCfiNo});
			storeValue("cfi", newCFIRows[0]);

			showAlert("Successfully cloned CFI. Redirecting...", "success");
			closeModal(Modal_Clone.name);
			navigateTo("CFI Details");
		} catch (err) {
			showAlert("Unable to clone CFI. Error: " + "error");
			throw err;
		}
	},

	async oldCloneCFI() {
		// check if there is an existing draft CFI for this project
		const draftProjectCFIs = await Select_DraftProjectCFIs.run();
		if (draftProjectCFIs.length > 0) {
			showAlert("A draft CFI already exists for " + data_table.triggeredRow.project_text + ". Please edit that CFI instead.", "error");
			return false;
		}

		// get source data to clone
		const source_cfi_no = data_table.triggeredRow.cfi_no;
		const [
			source_cfi,
			source_project_delivery_team,
			source_masterplanning_risk_question_answers,
			source_project_program,
			source_delivery_risk_question_answers,
			source_project_works
		] = await Promise.all([
			Select_CFI.run({cfi_no: source_cfi_no}),
			Select_ProjectDeliveryTeam.run({cfi_no: source_cfi_no}),
			Select_MasterplanningRiskQA.run({cfi_no: source_cfi_no}),
			Select_ProjectProgramme.run({cfi_no: source_cfi_no}),
			Select_DeliveryRiskQA.run({cfi_no: source_cfi_no}),
			Select_ProjectWork.run({cfi_no: source_cfi_no})
		]);
		const [
			source_budget_contributions,
			source_project_assessments
		] = await Promise.all([
			Select_BudgetContribution.run({project_work_ids: source_project_works.map(row => row.project_work_id)}),
			Select_ProjectAssessment.run({project_work_ids: source_project_works.map(row => row.project_work_id)})
		]);

		console.log('source_cfi:', source_cfi);
		console.log('source_project_delivery_team:', source_project_delivery_team);
		console.log('source_masterplanning_risk_question_answers:', source_masterplanning_risk_question_answers);
		console.log('source_project_program:', source_project_program);
		console.log('source_delivery_risk_question_answers:', source_delivery_risk_question_answers);
		console.log('source_project_works:', source_project_works);
		console.log('source_budget_contribution:', source_budget_contributions);
		console.log('source_project_assessment:', source_project_assessments);

		// create new CFI and related data
		await BEGIN.run();
		try {
			// create new cfi
			const new_cfi = await Clone_CFI.run({cfi: source_cfi[0]});
			const new_cfi_no = new_cfi[0].cfi_no;
			// create records reelated to new cfi
			console.log({source_project_delivery_team: this._escape_string_fields(source_project_delivery_team)});
			const [new_project_works, ...results] = await Promise.all([
				Clone_ProjectWork.run({new_cfi_no, source_project_works: this._escape_string_fields(source_project_works)}),
				Clone_ProjectDeliveryTeam.run({new_cfi_no, source_project_delivery_team: this._escape_string_fields(source_project_delivery_team)}),
				Clone_MasterplanningRiskQAs.run({new_cfi_no, source_masterplanning_risk_question_answers:  this._escape_string_fields(source_masterplanning_risk_question_answers)}),
				Clone_ProjectProgram.run({new_cfi_no, source_project_program:  this._escape_string_fields(source_project_program)}),
				Clone_DeliveryRiskQAs.run({new_cfi_no,source_delivery_risk_question_answers:  this._escape_string_fields(source_delivery_risk_question_answers)})
			])
			console.log("first clone set " + results);
			// create records related to new project works
			for (const new_project_work of new_project_works) {
				// need old project work id so we can tell which assessments/budgets below to this new work
				// identify old project work by matching on the description of work
				// this is fine because there is a unique constrint on cfi no and description of work
				console.log("Adding records for project work " + new_project_work.description_of_work);
				const source_project_work = source_project_works.find(row => row.description_of_work === new_project_work.description_of_work);
				const source_budget_contribution = source_budget_contributions.filter(row => row.project_work_id === source_project_work.project_work_id);
				const source_project_assessment = source_project_assessments.filter(row => row.project_work_id === source_project_work.project_work_id);
				await Promise.all([
					Clone_ProjectAssessment.run({new_project_work, source_project_assessment: this._escape_string_fields(source_project_assessment)}),
					Clone_BudgetContribution.run({new_project_work, source_budget_contribution: this._escape_string_fields(source_budget_contribution)})
				]);
			}
			await ROLLBACK.run(); // TODO: remove
		} catch (err) {
			await ROLLBACK.run();
			throw err;
		}



	}

}