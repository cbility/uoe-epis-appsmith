export default {
	checkNoUnsavedChanges () {
		const formData = update_form.formData;
		const sourceData = update_form.sourceData;
		console.log(formData);
		for (const key of Object.keys(formData)) {
			if (key === "projected_completion_date" && ((sourceData[key] ?? "") === formData[key])) {
				// for some reason appsmith coalesces null timestamps to empty strings in date fields
				continue;
			}
			if (sourceData[key] === formData[key] || formData[key] === undefined) {
				continue;
			} else {
				const err = `CFI form has been updated - ${key} is different to the saved version. Please either save or reset the form before submitting.`;
				showAlert(err, "error");
				throw new Error(err);
			}
		}
		return true;
	},
	checkFundingMismatchCheck() {
		const totalFunding = Select_BudgetContribution.data.reduce((sum, currentRow) => sum + currentRow.funding_amount, 0);
		const totalCost = Select_ProjectCosts.data.reduce((sum, currentRow) => sum + currentRow.gross_cost, 0);

		if (totalCost != totalFunding) {
			showAlert("Total funding £" + totalFunding.toFixed(2) + " is not equal to total cost £" + totalCost.toFixed(2) +". Please either correct this or check the box in 'Does funding match costs?'.", "warning");
			return false;
		} else {
			return true;
		}
	},
	calculatePaybackPeriod(total_cost, total_annual_cost_savings) {
		if (!total_annual_cost_savings) return null;
		const payback_period = total_cost / total_annual_cost_savings;
		const too_high_limit = 10;
		const good_limit = 7;
		let emoji;
		switch (true) {
			case (payback_period >= too_high_limit):
				emoji = "❌";
				break;
			case (payback_period < good_limit):
				emoji = "✅";
				break;
			default:
				emoji = "⚠";
		}
		return `${emoji} ${payback_period.toLocaleString("en-GB", {maximumFractionDigits: 1})} years`;
	},
	async updateCFI() {
		if (!appsmith.store.cfi.cfi_editable) {
			const err = "CFI has been submitted and so cannot be edited. Please create a new draft CFI instead.";
			showAlert(err, "error");
			throw new Error(err);
		}
		// begin transaction
		await BEGIN.run();
		try {
			// update internal details
			await Update_CFI.run(); // gets data directly from form
			// update project details
			await COMMIT.run();
			// display success message
			showAlert("Updated CFI ", "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
			throw err; //rethrow so promise rejects
		}
	},
	resetCostFundingExplanation() {
		if (!Checkbox_FundingMismatch.isChecked) {
			Input_whyFundingMismatch.setValue("");
		}
	},
	async updateCostFundingCheck() {
		if (!appsmith.store.cfi.cfi_editable) {
			const err = "CFI has been submitted and so cannot be edited. Please create a new draft CFI instead.";
			showAlert(err, "error");
			throw new Error(err);
		}
		try {
			// update cfi
			await Update_CFICostFundingMatch.run(); // gets data directly from form
			// display success message
			showAlert("Updated CFI ", "success")
			// refresh data
			await Select_CFI.run();
		} catch (err) {
			// display error message
			showAlert(err.message + ' Update failed...', "error");
			throw err; //rethrow so promise rejects
		}
	},
	async updateProjectFunding() {
		const fundingRow = Table_Budget.triggeredRow;
		
	},
	checkForLegacyProject() {
		// runs on page load
		if (appsmith.store.cfi.is_legacy) {
			showModal(Modal_LegacyProject.name);
		}
	}
}