export default {
	async onPageLoad() {
		await Promise.all(
			[
				Select_CFI.run(),
				Select_Project.run(),
				Select_AppPages.run(),
				Descriptions_CFI.run(),
				Descriptions_ProjectsView.run(),
				projects.init()
			]
		);
		await Promise.all(
			[
				Options_NetworkArea.run(),
				Options_Priority.run(),
				Options_RiskStatus.run(),
				Options_WorkType.run(),
				Select_Approvals.run(),
				Select_BudgetContribution.run(),
				Select_DRiskQuestionAnswers.run(),
				Select_MRiskQuestionAnswers.run(),
				Select_Programme.run(),
				Select_ProjectCosts.run(),
				Select_ProjectTeam.run(),
				Select_ProjectWork.run(),
				Select_Short_ProjectAssessment.run(),
				Options_Employee.run()
			]
		);
	},
	exportCFI() {
		throw new Error("Not Implemented");
	},
	aggregateProjectMetrics() {
		const data = appsmith.store.cfi;
		const totalCost = data.total_cost.toLocaleString("en-GB", {minimumFractionDigits:2, maximumFractionDigits:2});
		const approxAnnualAvoidedGhg = data.approximate_annual_avoided_ghg.toLocaleString("en-GB", {minimumFractionDigits:2, maximumFractionDigits:2});
		const approxAnnualAvoidedCosts = data.approximate_annual_avoided_cost.toLocaleString("en-GB", {minimumFractionDigits:2, maximumFractionDigits:2});
		const totalPayback = this.judgePaybackPeriod(data.simple_payback_period);
		const totalMAC = this.judgeSMAC(data.simple_marginal_abatement_cost);
		return {totalCost, approxAnnualAvoidedGhg, approxAnnualAvoidedCosts, totalPayback, totalMAC};
	},
	async reselectCFI() {
		const new_cfi = await Reselect_CFI.run();
		await Select_Approvals.run();
		storeValue("cfi", new_cfi[0]);
		await Select_CFI.run();

	},
	async approveCFI(autoApprove = false) {
		try {
			if (autoApprove) {
				await Insert_CFIAutoApproval.run();
				// supersede any existing approved cfi and mark this CFI as approved
				await Supersede_CFI.run({cfi_status_name: "3. Approved"});
				await Update_CFIStatus.run({cfi_status_name: "3. Approved"});
				showAlert("CFI submitted and automatically approved.", "success");
			} else {
				await BEGIN.run();
				await Insert_CFIApproval.run();
				if (Switch_Escalate.isSwitchedOn) {
					// send email to line manager
					await Email_LineManager.run();
					showAlert("CFI approval recorded and escalated to " + user.details.line_manager_email, "success");
				} else {
					// supersede any existing approved cfi and mark this CFI as approved
					await Supersede_CFI.run({cfi_status_name: "3. Approved"});
					await Update_CFIStatus.run({cfi_status_name: "3. Approved"});
					showAlert("CFI approval recorded - this CFI is now approved.", "success");
				}
				await COMMIT.run();
			}
		} catch (err) {
			showAlert("Error while approving CFI: " + err.message + ". Rolling back...", "error")
			await ROLLBACK.run()
			throw err; // rethrow so promise rejects
		}
		await this.reselectCFI();
	},
	async declineCFI() {
		try {
			await BEGIN.run();
			await Insert_CFIDeclinal.run();
			// supersede any existing declined cfis for this project and mark cfi as declined
			await Supersede_CFI.run({cfi_status_name: "4. Declined"});
			await Update_CFIStatus.run({cfi_status_name: "4. Declined"});
			await COMMIT.run();
			showAlert("CFI declined successfully.", "success");
			await this.reselectCFI();
		} catch (err) {
			showAlert("Error while declining CFI: " + err.message + ". Rolling back...", "error")
			await ROLLBACK.run()
			throw err; // rethrow so promise rejects
		}
	},
	async checkCFIAutoApproval() {
		const previousApprovedCFIs = await Select_PreviousApprovedCFI.run();
		if (previousApprovedCFIs.length == 0) {
			// cannot auto approve CFI if there is no approved CFI
			return false;
		}
		const currentCFIs = await Reselect_CFI.run();

		const previousApprovedCFI = previousApprovedCFIs[0];
		const currentCFI = currentCFIs[0];
		//auto approve if:
		//1. funding has changed less than 10%
		//2. overall payback has increased less than 10%

		let fundingChange = 0;
		if (!previousApprovedCFI.total_funding) {
			if (currentCFI.total_funding) {
				// cannot auto approve CFI if there is now funding and was not before
				console.log("Funding changed from " + previousApprovedCFI.total_funding + " to " + currentCFI.total_funding);
				return false;
			}
			// if there is not funding now and was not before leave the funding change at its initial value of 0
		} else {
			fundingChange = Math.abs(previousApprovedCFI.total_funding - currentCFI.total_funding)/previousApprovedCFI.total_funding
		}
		if (fundingChange > 0.1) {
			console.log("Funding changed by " + fundingChange*100 + "%.");
			return false;
		}

		let paybackChange = 0;
		if (!previousApprovedCFI.simple_payback_period) {
			if (currentCFI.simple_payback_period) {
				// cannot auto approve CFI if there is now payback period and was not before
				console.log("Payback period changed from " + previousApprovedCFI.simple_payback_period + " to " + currentCFI.simple_payback_period);
				return false;
			}
			// if there is not payback now and was not before leave the payback change at its initial value of 0
		} else {
			paybackChange = (currentCFI.simple_payback_period - previousApprovedCFI.simple_payback_period)/previousApprovedCFI.simple_payback_period;
		}
		if (paybackChange > 0.1) {
			console.log("Payback changed by " + paybackChange + " years.");
			return false;
		}

		// all checks passed
		return true;
	},
	async submitCFI() {
		try {
			await BEGIN.run();
			// supersede any existing submitted cfi for this project and mark cfi as submitted
			await Supersede_CFI.run({cfi_status_name: "2. Submitted/In Review"});
			await Submit_CFI.run();
			// check if CFI can be auto-approved
			const canBeAutoApproved = await this.checkCFIAutoApproval();
			if (canBeAutoApproved) {
				await this.approveCFI(true);
			} else {
				await this.reselectCFI();
				if (user.details.line_manager_email) {
					await Email_LineManager.run();
					showAlert("CFI successfully submitted for review. An email has been sent to " + user.details.line_manager_email, "success");
				} else {
					showAlert("CFI successfully submitted for review. No email has been sent as your EPIS profile does not have a line manager configured.", "success");
				}
			}
			await COMMIT.run();
			closeModal(Modal_Submit.name);

		} catch (err) {
			showAlert("Error while submitting CFI: " + err.message + ". Rolling back...", "error");
			await ROLLBACK.run();
			throw err; // rethrow so promise rejects
		}
	},
	checkQuestionAnswers() {
		// require comment when masterplanning risk not ticked
		for (const mQAnswer of Table_MasterplanningRiskAnswer.tableData) {
			if (!mQAnswer.question_answer && mQAnswer.commentary == null) {
				showAlert("All Masterplanning risk questions require a comment when not checked.", "error")
				return false;
			}
		}
		// require risk status selection for delivery risks
		for (const dQAnswer of Table_DeliveryRiskAnswers.tableData) {
			if (dQAnswer.risk_status == null) {
				showAlert("All Delivery risk questions require a risk status.", "error")
				return false;
			}
		}
		for (const teamMember of Table_ProjectTeam.tableData) {
			if (teamMember.employee_id == null) {
				showAlert("All project team roles must have a team member assigned.", "error")
				return false;
			}
		}
		return true;
	},
	checkNoUnsavedChanges() {
		const formData = Form_UpdateCFI.formData;
		const sourceData = Form_UpdateCFI.sourceData;
		console.log(formData);
		for (const key of Object.keys(formData)) {
			if (key === "projected_completion_date" && ((sourceData[key] ?? "") === formData[key])) {
				// for some reason appsmith coalesces null timestamps to empty strings in date fields so we can't check them
				continue;
			}
			// for each field check it is unedited or empty
			if (sourceData[key] === formData[key] || formData[key] === undefined) {
				continue;
			} else {
				const err = `One or more forms have been updated and not saved: ${key} on the form is different to its saved version. Please either save or reset the form before continuing.`;
				showAlert(err, "warning");
				throw new Error(err);
			}
		}
		//also check for the funding match checkbox
		if (Input_whyFundingMismatch.text !== Select_CFI.data[0].explain_cost_differs_funding) {
			const err = `The text in "Does funding match costs?" has a different value from the saved CFI. Please ensure you have clicked "Save" in "Does funding match costs?".`;
			showAlert(err, "error");
			throw new Error(err);
		}
		// if no problems return true
		return true;
	},
	async checkFundingMismatchCheck() {
		// check total funding and costs for each project work and display warning if any do not match
		for (const projectWork of Select_ProjectWork.data) {
			const totalFunding = Select_BudgetContribution.data.filter(row => row.project_work_id === projectWork.project_work_id).reduce((sum, currentRow) => sum + currentRow.funding_amount, 0);
			const allCosts = await Select_AllProjectCosts.run()
			const totalCost = allCosts.filter(row => row.project_work_id === projectWork.project_work_id).reduce((sum, currentRow) => sum + currentRow.gross_cost, 0);
			if (totalFunding != totalCost) {
				const errorText = "Total funding for project work '" + projectWork.description_of_work + "' of £" + totalFunding.toLocaleString(2, { minimumFractionDigits: 2 }) + " is not equal to total cost of £" + totalCost.toLocaleString(2, { minimumFractionDigits: 2 }) ;
				if (!Checkbox_FundingMismatch.isChecked) {
					// show alert and continue
					showAlert("Note: " + errorText + ". This is acceptable because you have unchecked the box in 'Does funding match costs?'.", "warning");
					// show the warning for at least 0.5s
					await new Promise(r => setTimeout(r, 2500));
					continue;
				}
				showAlert(errorText + ". Please either correct this or uncheck the box in 'Does funding match costs?'.", "error");
				// don't continue
				return false;
			}
		}
		// if we made it here then all funding and costs match, or all alerts have been displayed
		return true;
	},
	judgePaybackPeriod(payback_period) {
		if (payback_period == null) return "-";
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
		return `${emoji} ${payback_period.toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} years`;
	},
	judgeSMAC(smac) {
		if (smac == null) return "-";
		const too_high_limit = 600;
		const good_limit = 400;
		let emoji;
		switch (true) {
			case (smac >= too_high_limit):
				emoji = "❌";
				break;
			case (smac < good_limit):
				emoji = "✅";
				break;
			default:
				emoji = "⚠";
		}
		return `${emoji} £${smac.toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}/TCO2e`;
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
			showAlert("Successfully updated CFI.", "success")
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
			throw err; //rethrow so promise rejects
		}
	},
	resetCostFundingExplanation() {
		if (Checkbox_FundingMismatch.isChecked) {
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
			showAlert("Successfully updated CFI.", "success")
			// refresh data
			await Select_CFI.run();
		} catch (err) {
			// display error message
			showAlert(err.message + ' Update failed...', "error");
			throw err; //rethrow so promise rejects
		}
	},
	checkForLegacyProject() {
		// runs on page load
		if (appsmith.store.cfi.is_legacy) {
			showModal(Modal_LegacyProject.name);
		}
	}
}