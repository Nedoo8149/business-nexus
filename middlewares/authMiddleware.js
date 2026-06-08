import jwt from 'jsonwebtoken';

export const protect = (req, res, next) => {
  let token = req.headers.authorization;
  
  if (token && token.startsWith('Bearer')) {
    try {
      token = token.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded; // Isme user ki ID aur role hoga
      next();
    } catch (error) {
      res.status(401).json({ message: "Not authorized, token failed" });
    }
  } else {
    res.status(401).json({ message: "Not authorized, no token" });
  }
};

// --- ROLE BASED AUTHORIZATION ---
// Yeh check karega ke user ka role permission list mein hai ya nahi
export const authorize = (...roles) => {
  return (req, res, next) => {
    // req.user 'protect' middleware se aata hai
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: `Access Denied! ${req.user?.role || 'User'} is not authorized to access this route.` 
      });
    }
    next();
  };
};