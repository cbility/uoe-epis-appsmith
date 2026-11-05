export default {
	legacy_projects_filtered_out: false,
	async loadCFIs() {
		// Manually run this query on page load so that it picks up the defaults from URL parameters
		await Select_CFIs.run();
	},
	async cloneCFI() {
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
			source_project_work
		] = await Promise.all([
			Select_CFI.run({cfi_no: source_cfi_no}),
			Select_ProjectDeliveryTeam.run({cfi_no: source_cfi_no}),
			Select_MasterplanningRiskQA.run({cfi_no: source_cfi_no}),
			Select_ProjectProgramme.run({cfi_no: source_cfi_no}),
			Select_DeliveryRiskQA.run({cfi_no: source_cfi_no}),
			Select_ProjectWork.run({cfi_no: source_cfi_no})
		]);
		const [
			source_budget_contribution,
			source_project_assessment
		] = await Promise.all([
			Select_BudgetContribution.run({project_work_ids: source_project_work.map(row => row.project_work_id)}),
			Select_ProjectAssessment.run({project_work_ids: source_project_work.map(row => row.project_work_id)})
		]);

		console.log('source_cfi:', source_cfi);
		console.log('source_project_delivery_team:', source_project_delivery_team);
		console.log('source_masterplanning_risk_question_answers:', source_masterplanning_risk_question_answers);
		console.log('source_project_program:', source_project_program);
		console.log('source_delivery_risk_question_answers:', source_delivery_risk_question_answers);
		console.log('source_project_work:', source_project_work);
		console.log('source_budget_contribution:', source_budget_contribution);
		console.log('source_project_assessment:', source_project_assessment);

		// create new CFI and related data
		await BEGIN.run();
		try {

			const new_cfi = await Clone_CFI.run({cfi: source_cfi[0]});
			const new_cfi_no = new_cfi[0].cfi_no;
			const results = await Promise.all([
				Clone_ProjectDeliveryTeam.run({new_cfi_no, source_project_delivery_team}),
				Clone_MasterplanningRiskQAs.run(new_cfi_no, source_masterplanning_risk_question_answers),
				Clone_ProjectProgram.run(new_cfi_no, source_project_program)
			])
			console.log(results);
			await ROLLBACK.run();
		} catch (err) {
			await ROLLBACK.run();
			throw err;
		}



	}

}