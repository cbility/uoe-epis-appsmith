export default {
	cfi: _.zipObject(Descriptions_CFI.data?.map(row => row.column_name), Descriptions_CFI.data.map(row => row.comment)),
	projects: _.zipObject(Descriptions_ProjectsView.data?.map(row => row.column_name), Descriptions_ProjectsView.data.map(row => row.comment)),
	getApprovalButtonTooltip() {
		if (Button_Approve.isDisabled) {
			if (appsmith.store.cfi.cfi_status_name !== "2. Submitted/In Review") {
				// CFI is not up for approval
				return "This CFI has status '" + appsmith.store.cfi.cfi_status_name + "', so cannot be approved";
			} else {
				if (user.details.can_approve_cfis) {
					// User can approve CFIs but button is disabled, so they must already have approved it
					return "You are logged in as " + user.details.email + " and already recorded an approval against this CFI on " + Select_Approvals.data.find(row => row.approver_employee_id = user.details.employee_id).approval_date ?? "a previous date"
				} else {
					// user can't approve CFIs
					return "You are logged in as " + user.details.email + ", who is not allowed to approve CFIs"
				}
			}
		} else {
			// button is enabled
			"Approve this CFI"
		}
	},
	getDeclineButtonTooltip() {
		if (Button_Approve.isDisabled) {
			if (appsmith.store.cfi.cfi_status_name !== "2. Submitted/In Review") {
				// CFI is not up for declinal
				return "This CFI has status '" + appsmith.store.cfi.cfi_status_name + "', so cannot be declined";
			} else {
				if (user.details.can_approve_cfis) {
					// User can approve CFIs but button is disabled, so they must already have approved it
					return "You are logged in as " + user.details.email + " and already recorded an approval against this CFI on " + Select_Approvals.data.find(row => row.approver_employee_id = user.details.employee_id).approval_date ?? "a previous date"
				} else {
					// user can't approve CFIs
					return "You are logged in as " + user.details.email + ", who is not allowed to decline CFIs"
				}
			}
		} else {
			// button is enabled
			"Decline this CFI"
		}
	},
	getSubmissionButtonTooltip() {
		if (Button_Submit.isDisabled) {
			if (appsmith.store.cfi.cfi_editable) {
				// CFI is editable and submit button is disabled, so the form must be invalid
				console.log(Object.keys(Form_UpdateCFI.fieldState));
				for (const requiredField of Object.keys(Form_UpdateCFI.fieldState).filter(_field => Form_UpdateCFI.fieldState[_field].isRequired)) {
					if (Form_UpdateCFI.formData[requiredField] == null || Form_UpdateCFI.formData[requiredField] === "") {
						return requiredField + " is required and is empty. You need to fill out this field before you can submit the CFI."
					}
					return "You cannot submit the CFI because the form is not valid. Please go back and check for required fields that have not been filled."
				}
			} else {
				// CFI is not editable
				return "The CFI has already been submitted. If you need to make a change, create a copy of the CFI and resubmit the new version."
			}
		} else {
			// button is not disabled
			return "Submit the CFI for approval. Once a CFI has been submitted it can no longer be edited."
		}
	}
}
