export default {
	insertProjectWork () {
		Insert_ProjectWork.run().then(
			(inserted_rows) => {
				showAlert('Project work created. Redirecting...', 'success'); 
				storeValue("projectWork", inserted_rows[0]).then(
					() => {
						navigateTo("Edit Project Work")
					});
			}).catch((err) => {
			showAlert(err.message, 'error');
			throw err;
		});
	}
}