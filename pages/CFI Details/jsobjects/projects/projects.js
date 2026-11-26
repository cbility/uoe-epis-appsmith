export default {
	isLoading: true,
	myProjectCore: [],
	projects: [],
	allProjects: [],
	async init() {
		await this.setMyprojectCore();
		this.isLoading = false;
	},
	async getMyprojectCore() {
		try {
			const response = await Get_MyProjectCore.run();
			const data = response.trim()
			.split('\n')
			.map(line => JSON.parse(line));
			return data
		} catch(err) {
			showAlert("Failed to get myProject data from lakehouse: " + err.message, "error");
			throw err;
		}
	},
	async setMyprojectCore() {
		this.myProjectCore = await this.getMyprojectCore();
	},
	check() {
		return this.myProjectCore.find(row => row.project_code == "0201D8")
	}
}
