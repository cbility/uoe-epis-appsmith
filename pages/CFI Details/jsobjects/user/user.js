export default {
	details: null,
	async getUserDetails() {
		const userDetails = await Select_User.run();
		this.details = userDetails[0];
	}
}