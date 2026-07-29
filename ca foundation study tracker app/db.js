const DB_KEY = 'ca_tracker_state_v1';

const defaultSettings = {
  examDate: new Date(new Date().getFullYear(), 11, 15).toISOString().split('T')[0], // Default to Dec 15 of current year
  dailyTargetMinutes: 120,
  geminiApiKey: '' // User can input their API key for AI features
};

// Spaced Repetition configuration
const REVISION_INTERVALS = {
  0: 0,  // Not started
  1: 3,  // 1st Revision: 3 days
  2: 7,  // 2nd Revision: 7 days
  3: 15, // 3rd Revision: 15 days
  4: 30  // 4th+ Revision: 30 days
};

const db = {
  // Initialize state
  init() {
    let state = localStorage.getItem(DB_KEY);
    if (!state) {
      state = {
        track: undefined, // Will prompt user on first load
        syllabus: [], // Will load preset or custom depending on track
        logs: [],
        mockTests: [],
        settings: defaultSettings,
        ratings: [],
        xp: 0,
        level: 1,
        achievements: [],
        errorLog: [],
        flashcards: [],
        voiceNotes: [],
        pinnedNotes: [],
        chapterWeightage: {},
        examTags: {},
        focusSessions: [],
        backlogClearsHistory: []
      };
      this.save(state);
    }
    return this.load();
  },

  // Save full state
  save(state) {
    localStorage.setItem(DB_KEY, JSON.stringify(state));
  },

  // Load full state and ensure all schema properties exist
  load() {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return this.init();
    try {
      const parsed = JSON.parse(raw);
      // Ensure defaults are set
      if (!parsed.logs) parsed.logs = [];
      if (!parsed.mockTests) parsed.mockTests = [];
      if (!parsed.settings) parsed.settings = { ...defaultSettings };
      if (!parsed.ratings) parsed.ratings = [];
      
      // Upgrades for version additions
      if (parsed.xp === undefined) parsed.xp = 0;
      if (parsed.level === undefined) parsed.level = 1;
      if (parsed.achievements === undefined) parsed.achievements = [];
      if (parsed.errorLog === undefined) parsed.errorLog = [];
      if (parsed.flashcards === undefined) parsed.flashcards = [];
      if (parsed.voiceNotes === undefined) parsed.voiceNotes = [];
      if (parsed.pinnedNotes === undefined) parsed.pinnedNotes = [];
      if (parsed.chapterWeightage === undefined) parsed.chapterWeightage = {};
      if (parsed.examTags === undefined) parsed.examTags = {};
      if (parsed.focusSessions === undefined) parsed.focusSessions = [];
      if (parsed.backlogClearsHistory === undefined) parsed.backlogClearsHistory = [];
      
      // Migrate legacy syllabus to 'ca_foundation' track if track is undefined but syllabus exists
      if (parsed.track === undefined) {
        if (parsed.syllabus && parsed.syllabus.length > 0) {
          parsed.track = 'ca_foundation';
        }
      }

      // Preserve logged topic progress when loading preset track
      if (parsed.track === 'ca_foundation' || parsed.track === 'computer_science') {
        const preset = parsed.track === 'ca_foundation' ? window.DEFAULT_SYLLABUS : window.CS_SYLLABUS;
        if (preset && preset.length > 0) {
          // Map existing topic progress by topic name
          const progressByName = {};
          if (parsed.syllabus) {
            parsed.syllabus.forEach(paper => {
              if (paper.chapters) {
                paper.chapters.forEach(chapter => {
                  if (chapter.topics) {
                    chapter.topics.forEach(topic => {
                      progressByName[topic.name.toLowerCase().trim()] = {
                        status: topic.status,
                        notes: topic.notes,
                        revisionLevel: topic.revisionLevel,
                        confidence: topic.confidence,
                        nextRevisionDue: topic.nextRevisionDue
                      };
                    });
                  }
                });
              }
            });
          }

          // Deep-copy preset and map progress back
          const updatedSyllabus = JSON.parse(JSON.stringify(preset));
          updatedSyllabus.forEach(paper => {
            if (paper.chapters) {
              paper.chapters.forEach(chapter => {
                if (chapter.topics) {
                  chapter.topics.forEach(topic => {
                    const match = progressByName[topic.name.toLowerCase().trim()];
                    if (match) {
                      topic.status = match.status || 'red';
                      topic.notes = match.notes || '';
                      topic.revisionLevel = match.revisionLevel || 0;
                      topic.confidence = match.confidence || 1;
                      if (match.nextRevisionDue) {
                        topic.nextRevisionDue = match.nextRevisionDue;
                      }
                    }
                  });
                }
              });
            }
          });

          parsed.syllabus = updatedSyllabus;
        }
      } else {
        // Ensure custom syllabus topics have default confidence rating
        if (parsed.syllabus) {
          parsed.syllabus.forEach(paper => {
            if (paper.chapters) {
              paper.chapters.forEach(chapter => {
                if (chapter.topics) {
                  chapter.topics.forEach(topic => {
                    if (topic.confidence === undefined) topic.confidence = 1;
                  });
                }
              });
            }
          });
        }
      }

      return parsed;
    } catch (e) {
      console.error("Failed to parse database state. Resetting to defaults.", e);
      return this.reset();
    }
  },

  // Reset database to initial state
  reset() {
    localStorage.removeItem(DB_KEY);
    return this.init();
  },

  // Import full state (JSON string)
  importData(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.syllabus && Array.isArray(parsed.syllabus)) {
        this.save(parsed);
        return true;
      }
    } catch (e) {
      console.error("Invalid state import format", e);
    }
    return false;
  },

  // Set Track (CA Foundation, CS, Custom)
  setTrack(trackType) {
    const state = this.load();
    state.track = trackType;
    if (trackType === 'ca_foundation') {
      state.syllabus = window.DEFAULT_SYLLABUS || [];
    } else if (trackType === 'computer_science') {
      state.syllabus = window.CS_SYLLABUS || [];
    } else {
      state.syllabus = []; // Empty, customizable
    }
    
    // Reset stats
    state.xp = 0;
    state.level = 1;
    state.achievements = [];
    state.errorLog = [];
    state.flashcards = [];
    state.voiceNotes = [];
    state.pinnedNotes = [];
    state.chapterWeightage = {};
    state.examTags = {};
    state.focusSessions = [];
    state.backlogClearsHistory = [];

    this.save(state);
    return state;
  },

  // Custom Syllabus Editing Functions (Papers/Subjects)
  addPaper(name) {
    const state = this.load();
    const id = `paper-${Date.now()}`;
    state.syllabus.push({
      id,
      name,
      chapters: []
    });
    this.save(state);
    return state;
  },

  editPaperName(paperId, newName) {
    const state = this.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (paper) {
      paper.name = newName;
      this.save(state);
    }
    return state;
  },

  deletePaper(paperId) {
    const state = this.load();
    state.syllabus = state.syllabus.filter(p => p.id !== paperId);
    this.save(state);
    return state;
  },

  // Chapters Custom CRUD
  addChapter(paperId, name) {
    const state = this.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (paper) {
      const id = `chapter-${Date.now()}`;
      paper.chapters.push({
        id,
        name,
        topics: []
      });
      this.save(state);
    }
    return state;
  },

  editChapterName(paperId, chapterId, newName) {
    const state = this.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (paper) {
      const chapter = paper.chapters.find(c => c.id === chapterId);
      if (chapter) {
        chapter.name = newName;
        this.save(state);
      }
    }
    return state;
  },

  deleteChapter(paperId, chapterId) {
    const state = this.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (paper) {
      paper.chapters = paper.chapters.filter(c => c.id !== chapterId);
      this.save(state);
    }
    return state;
  },

  // Calculate chapter status color based on topics
  calculateChapterStatus(topics) {
    if (!topics || topics.length === 0) return 'red';
    
    let sum = 0;
    topics.forEach(t => {
      if (t.status === 'green') sum += 2;
      else if (t.status === 'yellow') sum += 1;
      // 'red' is 0
    });
    
    const average = sum / topics.length;
    
    if (average < 0.5) return 'red';
    if (average >= 1.5) return 'green';
    return 'yellow';
  },

  // Calculate paper overall completion percentages
  getPaperStats(paper) {
    if (!paper) return { total: 0, red: 0, yellow: 0, green: 0, progressPercent: 0 };
    let totalTopics = 0;
    let redCount = 0;
    let yellowCount = 0;
    let greenCount = 0;

    paper.chapters.forEach(chapter => {
      chapter.topics.forEach(topic => {
        totalTopics++;
        if (topic.status === 'green') greenCount++;
        else if (topic.status === 'yellow') yellowCount++;
        else redCount++;
      });
    });

    if (totalTopics === 0) return { total: 0, red: 0, yellow: 0, green: 0, progressPercent: 0 };

    const progressPercent = Math.round(((greenCount * 1 + yellowCount * 0.5) / totalTopics) * 100);

    return {
      total: totalTopics,
      red: redCount,
      yellow: yellowCount,
      green: greenCount,
      redPercent: Math.round((redCount / totalTopics) * 100),
      yellowPercent: Math.round((yellowCount / totalTopics) * 100),
      greenPercent: Math.round((greenCount / totalTopics) * 100),
      progressPercent
    };
  },

  // Get combined overall stats for all papers
  getOverallStats(syllabus) {
    let totalTopics = 0;
    let redCount = 0;
    let yellowCount = 0;
    let greenCount = 0;

    syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          totalTopics++;
          if (topic.status === 'green') greenCount++;
          else if (topic.status === 'yellow') yellowCount++;
          else redCount++;
        });
      });
    });

    if (totalTopics === 0) return { total: 0, red: 0, yellow: 0, green: 0, progressPercent: 0 };

    const progressPercent = Math.round(((greenCount * 1 + yellowCount * 0.5) / totalTopics) * 100);

    return {
      total: totalTopics,
      red: redCount,
      yellow: yellowCount,
      green: greenCount,
      redPercent: Math.round((redCount / totalTopics) * 100),
      yellowPercent: Math.round((yellowCount / totalTopics) * 100),
      greenPercent: Math.round((greenCount / totalTopics) * 100),
      progressPercent
    };
  },

  // Find a topic by ID
  findTopic(syllabus, topicId) {
    for (let paper of syllabus) {
      for (let chapter of paper.chapters) {
        for (let topic of chapter.topics) {
          if (topic.id === topicId) {
            return { paper, chapter, topic };
          }
        }
      }
    }
    return null;
  },

  // Update a single topic
  updateTopic(topicId, updates) {
    const state = this.load();
    const found = this.findTopic(state.syllabus, topicId);
    if (!found) return null;

    const { topic } = found;
    const oldStatus = topic.status;

    // Apply updates
    Object.assign(topic, updates);

    // If status is updated to yellow/green and nextRevisionDue doesn't exist, set default revision scheduling
    if ((topic.status === 'yellow' || topic.status === 'green') && !topic.nextRevisionDue) {
      const today = new Date().toISOString().split('T')[0];
      topic.lastStudied = topic.lastStudied || today;
      topic.revisionLevel = 1;
      topic.nextRevisionDue = this.calculateNextDueDate(today, 1);
    } else if (topic.status === 'red') {
      // Clear revision scheduling if reverted to red
      topic.nextRevisionDue = undefined;
      topic.revisionLevel = 0;
    }

    if (oldStatus === 'red' && (topic.status === 'yellow' || topic.status === 'green')) {
      this.trackBacklogCleared(state);
    }

    this.save(state);
    return state;
  },

  // Add a new topic to a chapter
  addTopic(paperId, chapterId, topicName) {
    const state = this.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (!paper) return null;
    const chapter = paper.chapters.find(c => c.id === chapterId);
    if (!chapter) return null;

    const newId = `topic-${Date.now()}`;
    const newTopic = {
      id: newId,
      name: topicName,
      status: 'red',
      notes: '',
      revisionLevel: 0,
      confidence: 1
    };

    chapter.topics.push(newTopic);
    this.save(state);
    return state;
  },

  // Edit a topic name
  editTopicName(topicId, newName) {
    const state = this.load();
    const found = this.findTopic(state.syllabus, topicId);
    if (!found) return null;

    found.topic.name = newName;
    this.save(state);
    return state;
  },

  // Delete a topic
  deleteTopic(topicId) {
    const state = this.load();
    let found = false;
    for (let paper of state.syllabus) {
      for (let chapter of paper.chapters) {
        const index = chapter.topics.findIndex(t => t.id === topicId);
        if (index !== -1) {
          chapter.topics.splice(index, 1);
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (found) {
      this.save(state);
    }
    return state;
  },

  // Calculate next revision date
  calculateNextDueDate(baseDateStr, level) {
    const baseDate = new Date(baseDateStr);
    const intervalDays = REVISION_INTERVALS[Math.min(level, 4)] || 3;
    baseDate.setDate(baseDate.getDate() + intervalDays);
    return baseDate.toISOString().split('T')[0];
  },

  // Perform a revision mark as revised (confidence is 1-5, optional statusUpgrade)
  markTopicRevised(topicId, rating, newStatus = null) {
    const state = this.load();
    const found = this.findTopic(state.syllabus, topicId);
    if (!found) return null;

    const { topic } = found;
    const today = new Date().toISOString().split('T')[0];

    topic.lastRevised = today;
    topic.revisionLevel = (topic.revisionLevel || 0) + 1;
    topic.nextRevisionDue = this.calculateNextDueDate(today, topic.revisionLevel);

    // Confidence rating handling
    let confValue = 3;
    if (typeof rating === 'number') {
      confValue = rating;
      topic.confidence = rating;
    } else {
      // Compatibility with old rating string
      if (rating === 'strong') {
        confValue = 5;
        topic.confidence = 5;
        topic.status = 'green';
      } else if (rating === 'moderate') {
        confValue = 3;
        topic.confidence = 3;
        if (topic.status === 'red') topic.status = 'yellow';
      } else {
        confValue = 1;
        topic.confidence = 1;
      }
    }

    if (newStatus) {
      const oldStatus = topic.status;
      topic.status = newStatus;
      if (oldStatus === 'red' && (newStatus === 'yellow' || newStatus === 'green')) {
        this.trackBacklogCleared(state);
      }
    }

    // Add study log entry for revision
    const logId = `log-${Date.now()}`;
    state.logs.push({
      id: logId,
      date: today,
      paperId: found.paper.id,
      chapterId: found.chapter.id,
      topicId: topic.id,
      durationMinutes: 15, // Default revision duration
      notes: `Spaced Revision #${topic.revisionLevel} completed (Confidence: ${confValue}/5)`
    });

    // Gamification XP Additions
    state.xp = (state.xp || 0) + 20; // 20 XP for revision
    this.addXp(state, 0); // Trigger check level ups

    // Achievements check
    let hasRed = false;
    let hasStudied = false;
    state.syllabus.forEach(p => {
      p.chapters.forEach(c => {
        c.topics.forEach(t => {
          if (t.status === 'red') hasRed = true;
          else hasStudied = true;
        });
      });
    });
    if (!hasRed && hasStudied) {
      this.unlockAchievement(state, 'backlog_cleared');
    }

    state.streak = this.getStreak(state.logs);
    if (state.streak >= 7) {
      this.unlockAchievement(state, 'streak_7');
    }

    this.checkStudyActivityAchievements(state, today);

    this.save(state);
    return state;
  },

  // Add study log entry manually
  addStudyLog(paperId, chapterId, topicId, durationMinutes, notes) {
    const state = this.load();
    const today = new Date().toISOString().split('T')[0];

    const logId = `log-${Date.now()}`;
    const duration = parseInt(durationMinutes, 10);
    const newLog = {
      id: logId,
      date: today,
      paperId,
      chapterId,
      topicId,
      durationMinutes: duration,
      notes
    };

    state.logs.push(newLog);

    // Update the topic's last studied date
    const found = this.findTopic(state.syllabus, topicId);
    if (found) {
      const oldStatus = found.topic.status;
      found.topic.lastStudied = today;
      // If it was red, upgrade it to yellow since they studied it once
      if (found.topic.status === 'red') {
        found.topic.status = 'yellow';
        found.topic.revisionLevel = 1;
        found.topic.nextRevisionDue = this.calculateNextDueDate(today, 1);
        this.trackBacklogCleared(state);
      }
    }

    // Gamification XP Additions
    // 10 XP for starting study + 1 XP per minute studied
    const gainedXp = 10 + Math.min(duration, 120);
    this.addXp(state, gainedXp);

    this.checkStudyActivityAchievements(state, today);

    this.save(state);
    return state;
  },

  // Delete a study log
  deleteStudyLog(logId) {
    const state = this.load();
    state.logs = state.logs.filter(l => l.id !== logId);
    this.save(state);
    return state;
  },

  // Add mock test score
  addMockTest(title, date, paperId, totalMarks, obtainedMarks, topicPerformance, notes) {
    const state = this.load();
    const testId = `test-${Date.now()}`;
    const total = parseInt(totalMarks, 10);
    const obtained = parseInt(obtainedMarks, 10);
    const newTest = {
      id: testId,
      title,
      date,
      paperId,
      totalMarks: total,
      obtainedMarks: obtained,
      topicPerformance, // Key-value object: { topicId: 'weak' | 'moderate' | 'strong' }
      notes
    };

    state.mockTests.push(newTest);

    // Apply topic performance checks to adjust syllabus if weak/strong
    if (topicPerformance) {
      Object.keys(topicPerformance).forEach(topicId => {
        const perf = topicPerformance[topicId];
        const found = db.findTopic(state.syllabus, topicId);
        if (found) {
          if (perf === 'weak') {
            // Flag as needs revision (yellow or red)
            if (found.topic.status === 'green') {
              found.topic.status = 'yellow';
              // Reset revision level to make it due sooner
              found.topic.revisionLevel = 1;
              found.topic.nextRevisionDue = this.calculateNextDueDate(new Date().toISOString().split('T')[0], 1);
            }
            // Auto feed wrong answer into the error log (Mistake Log)
            const id = `mistake-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
            state.errorLog.push({
              id,
              date: new Date().toISOString().split('T')[0],
              paperId: found.paper.id,
              chapterId: found.chapter.id,
              topicId: found.topic.id,
              questionDetails: `Mock Test question on "${found.topic.name}" from ${title}`,
              reasonTag: 'concept_gap', // Default reason
              notes: 'Added automatically from weak score in Mock Test.',
              resolved: false
            });
          } else if (perf === 'strong') {
            found.topic.status = 'green';
          }
        }
      });
    }

    // Award XP for taking a Mock Test: 100 XP!
    this.addXp(state, 100);

    this.save(state);
    return state;
  },

  // Delete mock test
  deleteMockTest(testId) {
    const state = this.load();
    state.mockTests = state.mockTests.filter(t => t.id !== testId);
    this.save(state);
    return state;
  },

  // Update Settings
  updateSettings(settingsUpdates) {
    const state = this.load();
    state.settings = { ...state.settings, ...settingsUpdates };
    this.save(state);
    return state;
  },

  // Calculate current study streak
  getStreak(logs) {
    if (!logs || logs.length === 0) return 0;
    
    // Extract unique dates of study, sorted descending
    const uniqueDates = [...new Set(logs.map(l => l.date))].sort((a, b) => new Date(b) - new Date(a));
    
    if (uniqueDates.length === 0) return 0;

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    // If the latest study log is not from today or yesterday, streak is broken (0)
    if (uniqueDates[0] !== todayStr && uniqueDates[0] !== yesterdayStr) {
      return 0;
    }

    let streak = 1;
    for (let i = 0; i < uniqueDates.length - 1; i++) {
      const d1 = new Date(uniqueDates[i]);
      const d2 = new Date(uniqueDates[i + 1]);
      const diffTime = Math.abs(d1 - d2);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        streak++;
      } else if (diffDays > 1) {
        break; // Streak broken
      }
    }
    return streak;
  },

  // Save subject confidence rating
  addPaperRating(paperId, rating) {
    const state = this.load();
    const ratingId = `rating-${Date.now()}`;
    const date = new Date().toISOString().split('T')[0];
    const timestamp = Date.now();
    
    if (!state.ratings) state.ratings = [];
    
    state.ratings.push({
      id: ratingId,
      paperId,
      rating: parseInt(rating, 10),
      date,
      timestamp
    });
    this.save(state);
    return state;
  },

  // Get most recent rating for a subject
  getLatestRating(paperId) {
    const state = this.load();
    if (!state.ratings || state.ratings.length === 0) return 0;
    const paperRatings = state.ratings.filter(r => r.paperId === paperId);
    if (paperRatings.length === 0) return 0;
    
    // Sort descending by timestamp
    paperRatings.sort((a, b) => b.timestamp - a.timestamp);
    return paperRatings[0].rating;
  },

  // Get chronological history of ratings for a subject
  getRatingHistory(paperId) {
    const state = this.load();
    if (!state.ratings) return [];
    return state.ratings
      .filter(r => r.paperId === paperId)
      .sort((a, b) => a.timestamp - b.timestamp);
  },

  // Pinned Notes / Cheat Sheet
  togglePinNote(topicId, noteText) {
    const state = this.load();
    if (!state.pinnedNotes) state.pinnedNotes = [];
    const index = state.pinnedNotes.findIndex(p => p.topicId === topicId);
    if (index === -1) {
      state.pinnedNotes.push({
        topicId,
        noteText,
        date: new Date().toISOString().split('T')[0]
      });
      // Gained XP
      state.xp = (state.xp || 0) + 5;
    } else {
      state.pinnedNotes.splice(index, 1);
    }
    this.save(state);
    return state;
  },

  // Chapter Weightage
  setChapterWeightage(chapterId, weightage) {
    const state = this.load();
    if (!state.chapterWeightage) state.chapterWeightage = {};
    state.chapterWeightage[chapterId] = weightage;
    this.save(state);
    return state;
  },

  // Exam Tagging (appeared in past papers or RTP/MTP)
  toggleTopicExamTag(topicId, tag) {
    const state = this.load();
    if (!state.examTags) state.examTags = {};
    if (!state.examTags[topicId]) state.examTags[topicId] = [];
    const index = state.examTags[topicId].indexOf(tag);
    if (index === -1) {
      state.examTags[topicId].push(tag);
    } else {
      state.examTags[topicId].splice(index, 1);
    }
    this.save(state);
    return state;
  },

  // Error Log Mistakes CRUD
  addMistake(paperId, chapterId, topicId, questionDetails, reasonTag, notes) {
    const state = this.load();
    const id = `mistake-${Date.now()}`;
    state.errorLog.push({
      id,
      date: new Date().toISOString().split('T')[0],
      paperId,
      chapterId,
      topicId,
      questionDetails,
      reasonTag, // 'silly', 'concept_gap', 'time_out', 'misread'
      notes,
      resolved: false
    });
    
    // Gained XP
    this.addXp(state, 10);
    this.save(state);
    return state;
  },

  resolveMistake(mistakeId, resolved) {
    const state = this.load();
    const mistake = state.errorLog.find(m => m.id === mistakeId);
    if (mistake) {
      mistake.resolved = resolved;
      if (resolved) {
        this.addXp(state, 20); // 20 XP for resolving mistake
      }
      this.save(state);
    }
    return state;
  },

  deleteMistake(mistakeId) {
    const state = this.load();
    state.errorLog = state.errorLog.filter(m => m.id !== mistakeId);
    this.save(state);
    return state;
  },

  // Flashcards CRUD
  addFlashcard(topicId, question, answer, type = 'user') {
    const state = this.load();
    const id = `card-${Date.now()}`;
    state.flashcards.push({
      id,
      topicId,
      question,
      answer,
      createdType: type
    });
    this.save(state);
    return state;
  },

  deleteFlashcard(cardId) {
    const state = this.load();
    state.flashcards = state.flashcards.filter(c => c.id !== cardId);
    this.save(state);
    return state;
  },

  // Voice Notes CRUD
  addVoiceNote(topicId, audioData, duration) {
    const state = this.load();
    const id = `vn-${Date.now()}`;
    state.voiceNotes.push({
      id,
      topicId,
      audioData,
      date: new Date().toISOString().split('T')[0],
      duration
    });
    this.save(state);
    return state;
  },

  deleteVoiceNote(vnId) {
    const state = this.load();
    state.voiceNotes = state.voiceNotes.filter(v => v.id !== vnId);
    this.save(state);
    return state;
  },

  // Log Focus Session
  addFocusSession(topicId, durationMinutes) {
    const state = this.load();
    const id = `focus-${Date.now()}`;
    if (!state.focusSessions) state.focusSessions = [];
    state.focusSessions.push({
      id,
      topicId,
      durationMinutes,
      date: new Date().toISOString().split('T')[0]
    });

    // Add study log automatically for this focus session
    const found = this.findTopic(state.syllabus, topicId);
    if (found) {
      const today = new Date().toISOString().split('T')[0];
      state.logs.push({
        id: `log-focus-${Date.now()}`,
        date: today,
        paperId: found.paper.id,
        chapterId: found.chapter.id,
        topicId: topicId,
        durationMinutes,
        notes: `Focus Pomodoro session (${durationMinutes}m)`
      });
      found.topic.lastStudied = today;
      if (found.topic.status === 'red') {
        found.topic.status = 'yellow';
        found.topic.revisionLevel = 1;
        found.topic.nextRevisionDue = this.calculateNextDueDate(today, 1);
        this.trackBacklogCleared(state);
      }
    }

    // Reward XP for Focus session: 1 XP per minute studied + 15 focus bonus XP!
    this.addXp(state, parseInt(durationMinutes, 10) + 15);
    this.save(state);
    return state;
  },

  // Gamification helper
  addXp(state, amount) {
    state.xp = (state.xp || 0) + amount;
    const newLevel = Math.floor(state.xp / 100) + 1;
    if (newLevel > (state.level || 1)) {
      state.level = newLevel;
      state.levelUpTriggered = true; // Flashes in UI
      
      if (newLevel >= 10) {
        this.unlockAchievement(state, 'exam_ready');
      }
    }
  },

  unlockAchievement(state, achievementId) {
    if (!state.achievements) state.achievements = [];
    if (!state.achievements.includes(achievementId)) {
      state.achievements.push(achievementId);
      state.newAchievementTriggered = achievementId; // Trigger visual alert
    }
  },

  trackBacklogCleared(state) {
    if (!state.backlogClearsHistory) state.backlogClearsHistory = [];
    state.backlogClearsHistory.push(Date.now());
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    state.backlogClearsHistory = state.backlogClearsHistory.filter(t => t >= sevenDaysAgo);
    if (state.backlogClearsHistory.length >= 5) {
      this.unlockAchievement(state, 'comeback_kid');
    }
  },

  checkStudyActivityAchievements(state, dateStr) {
    const hour = new Date().getHours();
    if (hour >= 22 || hour < 4) {
      this.unlockAchievement(state, 'night_owl');
    }
  }
};

window.db = db;
