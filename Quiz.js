function getMonth(number){
    const months = [
        "January", "February", "March", "April", "May", "June", "July", "August",
        "September", "October", "November", "December"
    ];

  if(!Number.isInteger(number) || number < 1 || number > 12) {
    return "Invalid Month";
  }
    return months[number - 1];
}

 module.exports = getMonth;