export default {
	legacy_projects_filtered_out: false,
	async loadCFIs() {
		// Manually run this query on page load so that it picks up the defaults from URL parameters
		MultiSelectProject.setSelectedOptions(appsmith.URL.queryParams.projectIds ?? []);
		await Select_CFIs.run();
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
	async checkCFICloneable() {
		const draftProjectCFIs = await Select_DraftProjectCFIs.run();
		if (draftProjectCFIs.length > 0) {
			showAlert("A draft CFI already exists for " + data_table.triggeredRow.project_text + ". Please edit that CFI instead.", "error");
			throw new Error("CFI cannot be cloned.");
		}
		const laterProjectCFIs = await Select_LaterProjectCFIs.run();

		if (laterProjectCFIs.length === 1) {
			showAlert("There is a CFI for this project with a later version number than the CFI you are cloning. Please clone the latest CFI instead.", "error");
			throw new Error("CFI cannot be cloned.");
		} else if (laterProjectCFIs.length > 0) {
			showAlert("There are " + laterProjectCFIs.length + " CFIs for this project with later version numbers than the CFI you are cloning. Please clone the latest CFI instead.", "error");
			throw new Error("CFI cannot be cloned.");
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
	}

}