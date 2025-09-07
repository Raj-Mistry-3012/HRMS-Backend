const { getIo, users } = require("./socket");

const sendNotification = (userId, notification) => {
  const io = getIo();
  for (let i = 0; i < userId.length; i++) {
    // Find all socket IDs for this user
    for (let socketId in users) {
      if (users[socketId] === userId[i]) {
        io.to(socketId).emit(notification.type, notification);
      }
    }
  }
};

module.exports = { sendNotification };
