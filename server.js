const authenticateToken = require("./middleware/authMiddleware");
require("dotenv").config();
const express = require("express");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const app = express();
const prisma = new PrismaClient();

app.use(express.json());

const PORT = 3000;
const SALT_ROUNDS = 10;


app.post("/api/register", async (req, res) => {
  try {
    const { username, password } = req.body;

   
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required."
      });
    }

   
    const existingUser = await prisma.user.findUnique({
      where: { username }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Username already exists. Please choose another username."
      });
    }

   
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

   
    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword
      }
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully.",
      user: {
        id: user.id,
        username: user.username
      }
    });

  } catch (error) {

  
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Username already exists. Please choose another username."
      });
    }

    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again later."
    });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required."
      });
    }

   
    const user = await prisma.user.findUnique({
      where: { username }
    });
  

    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password."
      });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
  return res.status(423).json({
    success: false,
    message: "Account is locked. Try again later.",
    unlockTime: user.lockedUntil
  });
}

    
  
    
const isPasswordCorrect = await bcrypt.compare(password, user.password);

if (!isPasswordCorrect) {

  
  await prisma.LoginAttempt.create({
    data: {
      userId: user.id,
      success: false
    }
  });
  const twelvehours = new Date(Date.now()-12*60*60*1000);
  const failedattempt = await prisma.LoginAttempt.count({
    where:{
      userId: user.id,
      success: false,
      createdAt:{
        gte: twelvehours
      }
    }
  });
  if(failedattempt>=5){
    
    const unlocktime = new Date(Date.now()+12*60*60*1000);
   
    await prisma.user.update({
      where:{
        id:user.id

      },
      
      data : {
        
        lockedUntil:unlocktime
      },
    })
    return res.status(423).json({
    success: false,
    message: "Account locked. Try again after 12 hours.",
    unlockTime: unlocktime
   });
  }

  return res.status(401).json({
    success: false,
    message: "Invalid username or password."
  });
}
await prisma.LoginAttempt.deleteMany({
  where: {
    userId: user.id,
    success: false
  }
});

    
    const token = jwt.sign(
  {
    id: user.id,
    username: user.username
  },
  process.env.JWT_SECRET,
  {
    expiresIn: "1h"
  }
);

return res.status(200).json({
  success: true,
  message: "Login successful.",
  token: token,
  user: {
    id: user.id,
    username: user.username
  }
});

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong."
    });
  }
});

app.get("/api/home", authenticateToken, (req, res) => {
  res.json({
    message: `Welcome, ${req.user.username}`
  });
});


app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});