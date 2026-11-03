export default {
	async redirect() {
		if (appsmith.URL.queryParams.debug == "true") {
			throw new Error("DebugMode");
		}
		const cfi_no = appsmith.URL.queryParams.cfi_no;
		if (cfi_no === undefined) {
			showAlert("No 'cfi_no' specified in URL. Redirecting to Dashboard...");
			navigateTo("Dashboard");
		}
		const cfi = await Select_CFI.run();
		storeValue("cfi", cfi[0]);
		navigateTo("CFI Details");
	}
}