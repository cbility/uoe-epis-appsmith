export default {
	getGreeting () {
		const hour = new Date().getHours();

		if (hour < 12) {
			return "Good morning";
		} else if (hour < 17) {
			return "Good afternoon";
		} else {
			return "Good evening";
		}
	},
	async checkUser() {
		const currentUser = await Select_CurrentUser.run();
		if (currentUser.length == 0) {
			showAlert("You are logged in using email " + appsmith.user.email + ". This email is not registered to any EPIS profile. Please contact an admin.", "warning");
		}
	}
}