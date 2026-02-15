import bcrypt from 'bcryptjs';

// In-memory store
const users = [];

class User {
  constructor(data) {
    this._id = data._id || Math.random().toString(36).substr(2, 9);
    this.name = data.name;
    this.email = data.email;
    this.password = data.password;
    this.avatar = data.avatar || '';
    this.plan = data.plan || 'free';
    this.credits = data.credits !== undefined ? data.credits : 2;
    this.totalMinutesDubbed = data.totalMinutesDubbed || 0;
    this.projectsCompleted = data.projectsCompleted || 0;
    this.apiKeys = data.apiKeys || [];
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  async save() {
    const existingIndex = users.findIndex(u => u._id === this._id);

    // Hash password if it looks plain (simple check, in real app tracking 'isModified' is better)
    // Here we assume if it's being saved for the first time or completely replaced, we hash if not already hashed
    // But since we can't easily tell if it's hashed, a simple heuristic:
    if (this.password && !this.password.startsWith('$2a$')) {
      this.password = await bcrypt.hash(this.password, 12);
    }

    if (existingIndex >= 0) {
      this.updatedAt = new Date();
      users[existingIndex] = this;
    } else {
      users.push(this);
    }
    return this;
  }

  async comparePassword(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
  }

  // Static methods to mock Mongoose
  static async findOne(query) {
    const user = users.find(u => {
      for (const key in query) {
        if (u[key] !== query[key]) return false;
      }
      return true;
    });
    return user ? new User(user) : null;
  }

  static findById(id) {
    // Return a chainable object to handle .select()
    const user = users.find(u => u._id === id);
    return {
      select: function () { return user ? new User(user) : null; }, // Mock select, simply return full user
      then: function (resolve) { resolve(user ? new User(user) : null); } // Make it awaitable
    };
  }

  static findByIdAndUpdate(id, update, options) {
    const index = users.findIndex(u => u._id === id);
    if (index === -1) {
      return { select: () => null, then: (r) => r(null) };
    }

    // Check for $inc operator
    if (update.$inc) {
      for (const key in update.$inc) {
        users[index][key] = (users[index][key] || 0) + update.$inc[key];
      }
      delete update.$inc;
    }

    const updatedUser = { ...users[index], ...update, updatedAt: new Date() };
    users[index] = updatedUser;

    return {
      select: function () { return new User(updatedUser); },
      then: function (resolve) { resolve(new User(updatedUser)); }
    };
  }
}

export default User;
