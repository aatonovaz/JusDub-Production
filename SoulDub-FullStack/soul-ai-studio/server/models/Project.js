// In-memory store
let projects = [];

class Project {
  constructor(data) {
    this._id = data._id || Math.random().toString(36).substr(2, 9);
    this.userId = data.userId;
    this.name = data.name;
    this.originalFileName = data.originalFileName;
    this.filePath = data.filePath;
    this.fileSize = data.fileSize;
    this.targetLanguage = data.targetLanguage;
    this.dialect = data.dialect;
    this.settings = data.settings || {};
    this.status = data.status || 'processing';
    this.externalJobId = data.externalJobId || null;
    this.segments = data.segments || [];
    this.processingLogs = data.processingLogs || [];
    this.results = data.results || {};
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  async save() {
    const existingIndex = projects.findIndex(p => p._id === this._id);
    if (existingIndex >= 0) {
      this.updatedAt = new Date();
      projects[existingIndex] = this;
    } else {
      projects.push(this);
    }
    return this;
  }

  // Static methods to mock Mongoose
  static async findOne(query) {
    const project = projects.find(p => {
      for (const key in query) {
        if (p[key] !== query[key]) return false;
      }
      return true;
    });
    return project ? new Project(project) : null;
  }

  static find(query) {
    let filtered = projects.filter(p => {
      for (const key in query) {
        if (p[key] !== query[key]) return false;
      }
      return true;
    });

    // Mock chainable logic for sort and limit
    return {
      sort: (criteria) => {
        // Simple sort by createdAt descending if requested
        if (criteria.createdAt === -1) {
          filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        return {
          limit: (n) => filtered.slice(0, n),
          then: (resolve) => resolve(filtered) // In case limit isn't called
        };
      },
      then: (resolve) => resolve(filtered)
    };
  }

  static async findOneAndDelete(query) {
    const index = projects.findIndex(p => {
      for (const key in query) {
        if (p[key] !== query[key]) return false;
      }
      return true;
    });

    if (index !== -1) {
      projects.splice(index, 1);
      return true;
    }
    return null;
  }
}

export default Project;
