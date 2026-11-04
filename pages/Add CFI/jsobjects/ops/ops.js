export default {

	async createCFI() {
		// begin transaction
		await BEGIN.run();
		try {
			const result = await Insert_CFI.run(); // gets data directly from form
			const cfi_no = result[0].cfi_no;
			console.log(result);
			console.log(cfi_no);
			showAlert("Successfully created CFI. Redirecting...", "success");
			const cfi_result = await Select_CFI.run({cfi_no});
			const cfi = cfi_result[0];
			storeValue("cfi", cfi)
			//navigateTo("CFI Details")
			await COMMIT.run();
		} catch (err) {
			// display error message
			showAlert(err.message + ' Rolling back changes...', "error");
			await ROLLBACK.run();
			throw err; //rethrow so promise rejects
		}
	},

	async validateSelectedProject() {
		const existingProjectCFIs = await Select_CFI.run();
		if (existingProjectCFIs.length > 0) {
			showAlert("Project '" + Select_Project.selectedOptionLabel + "' already has " + existingProjectCFIs.length + " existing CFI" + (existingProjectCFIs.length === 1 ? "" : "s") + ". Please return to the previous page and either edit the existing draft or create a new draft from a submitted CFI.", "warning");
			// deselect option
			Select_Project.setSelectedOption("");
		}
	},

	async validateSelectedBuilding() {
		const selectedBuildingNumber = Select_Building.selectedOptionValue;
		const selectedBuilding = Options_Buildings.data.find(row => row["bl.bl_id"] == selectedBuildingNumber);
		if (selectedBuilding["bl.bl_status"] !== "A") {
			// if building is not active
			showAlert(Select_Building.selectedOptionLabel + " is marked as inactive in Archibus. Are you sure you have selected the correct building?", "warning");
		}
	}
}