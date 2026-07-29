// Core Application Logic

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Database
  db.init();

  // Setup UI Router & Event Listeners
  ui.init();

  // Initial Renders
  ui.renderAll();
});

// User Interface and Router Controller
const ui = {
  currentView: 'dashboard',
  selectedPaperTab: 'paper-1',
  activeModalStatus: 'red',
  activeFocusTimer: null,
  focusMinsRemaining: 25,
  focusSecsRemaining: 0,
  isFocusRunning: false,
  selectedTopicForDoubt: null,
  activeQuizDeck: [],
  activeQuizIndex: 0,
  activeQuizFlipped: false,
  mockExamTimerInterval: null,
  mockExamTimeRemaining: 0,
  activeMockExamPaperId: null,
  activeMockExamTitle: '',
  audioRecorder: null,
  audioChunks: [],
  isRecordingVoice: false,
  voiceRecordTopicId: null,

  init() {
    // 1. Navigation Event Listeners
    const navItems = document.querySelectorAll('.nav-item, .mobile-nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        const viewId = item.getAttribute('data-view');
        if (viewId === 'more') {
          // mobile toggle settings/more
          this.switchView('settings');
        } else if (viewId) {
          this.switchView(viewId);
        }
      });
    });

    // Check if user has picked a track. If not, open track selector modal
    const state = db.load();
    if (!state.track) {
      this.openModal('modal-track-selection');
    }

    // 2. Open Modal Actions
    document.getElementById('btn-quick-study-log').addEventListener('click', () => {
      this.openStudyLogModal();
    });
    document.getElementById('btn-add-mock-test').addEventListener('click', () => {
      this.openMockTestModal();
    });
    document.getElementById('btn-generate-study-plan').addEventListener('click', () => {
      this.generateSmartStudyPlan();
    });
    document.getElementById('btn-add-mistake-log').addEventListener('click', () => {
      this.openMistakeModal();
    });
    document.getElementById('btn-add-flashcard').addEventListener('click', () => {
      this.openFlashcardModal();
    });
    document.getElementById('btn-start-quiz-mode').addEventListener('click', () => {
      this.startQuizMode();
    });
    document.getElementById('btn-start-simulator').addEventListener('click', () => {
      this.startMockSimulator();
    });
    document.getElementById('btn-export-cheat-sheet').addEventListener('click', () => {
      this.exportCheatSheet();
    });

    // 3. Save Modal Actions
    document.getElementById('btn-save-topic-details').addEventListener('click', () => {
      this.saveTopicDetails();
    });
    document.getElementById('btn-save-study-log').addEventListener('click', () => {
      this.saveStudyLog();
    });
    document.getElementById('btn-save-mock-test').addEventListener('click', () => {
      this.saveMockTest();
    });
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      this.saveSettings();
    });
    document.getElementById('btn-save-mistake').addEventListener('click', () => {
      this.saveMistake();
    });
    document.getElementById('btn-save-flashcard').addEventListener('click', () => {
      this.saveFlashcard();
    });
    document.getElementById('btn-submit-revision-stars').addEventListener('click', () => {
      this.submitRevisionStars();
    });

    // 4. Dropdown Cascades for Study Log Modal
    const studyPaperSelect = document.getElementById('log-paper-select');
    studyPaperSelect.addEventListener('change', () => {
      this.syncSyllabusDropdowns('log-paper-select', 'log-chapter-select', 'log-topic-select');
    });
    const studyChapterSelect = document.getElementById('log-chapter-select');
    studyChapterSelect.addEventListener('change', () => {
      this.syncTopicDropdown('log-chapter-select', 'log-topic-select');
    });

    // Dropdown Cascades for Mistake Log Modal
    const mistakePaperSelect = document.getElementById('mistake-paper-select');
    mistakePaperSelect.addEventListener('change', () => {
      this.syncSyllabusDropdowns('mistake-paper-select', 'mistake-chapter-select', 'mistake-topic-select');
    });
    const mistakeChapterSelect = document.getElementById('mistake-chapter-select');
    mistakeChapterSelect.addEventListener('change', () => {
      this.syncTopicDropdown('mistake-chapter-select', 'mistake-topic-select');
    });

    const mockPaperSelect = document.getElementById('mock-paper-select');
    mockPaperSelect.addEventListener('change', () => {
      this.syncMockTopicBreakdown();
    });

    // 5. Settings Actions
    document.getElementById('btn-export-backup').addEventListener('click', () => {
      this.exportBackup();
    });
    document.getElementById('import-backup-file').addEventListener('change', (e) => {
      this.importBackup(e);
    });
    document.getElementById('btn-reset-db').addEventListener('click', () => {
      this.resetDatabase();
    });

    // 6. Focus Timer Buttons
    document.getElementById('btn-focus-start').addEventListener('click', () => {
      this.toggleFocusTimer();
    });
    document.getElementById('btn-focus-reset').addEventListener('click', () => {
      this.resetFocusTimer();
    });

    // 7. Flashcard Tinder Swipe Button Handlers
    document.getElementById('active-quiz-card').addEventListener('click', () => {
      this.flipQuizCard();
    });
    document.getElementById('btn-quiz-swipe-left').addEventListener('click', () => {
      this.handleQuizSwipe(false);
    });
    document.getElementById('btn-quiz-swipe-right').addEventListener('click', () => {
      this.handleQuizSwipe(true);
    });
    document.getElementById('btn-exit-quiz').addEventListener('click', () => {
      document.getElementById('quiz-swiper-overlay').style.display = 'none';
    });

    // 8. AI Doubt Solver send trigger
    document.getElementById('btn-send-doubt').addEventListener('click', () => {
      this.askAIDoubt();
    });
    document.getElementById('modal-chat-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.askAIDoubt();
    });
    document.getElementById('btn-ai-generate-card').addEventListener('click', () => {
      this.generateAIFlashcard();
    });

    // 9. Pin Note to Cheat Sheet button
    document.getElementById('btn-pin-note-cheat').addEventListener('click', () => {
      this.pinCurrentNoteToCheatSheet();
    });

    // 10. Voice Recorder trigger setup
    document.getElementById('btn-record-voice').addEventListener('click', () => {
      this.toggleVoiceRecording();
    });

    // 11. timed exam buttons
    document.getElementById('btn-end-simulator-cancel').addEventListener('click', () => {
      this.stopMockSimulator(false);
    });
    document.getElementById('btn-end-simulator-submit').addEventListener('click', () => {
      this.stopMockSimulator(true);
    });

    // Request settings load/reminders initial trigger
    this.triggerDailyReminders(state);
  },

  // First Run Selection
  selectFirstTrack(trackType) {
    db.setTrack(trackType);
    this.closeModal('modal-track-selection');
    
    // Choose active paper tab depending on track
    const state = db.load();
    if (state.syllabus && state.syllabus.length > 0) {
      this.selectedPaperTab = state.syllabus[0].id;
    }
    
    this.renderAll();
  },

  // Switch Screen View
  switchView(viewId) {
    this.currentView = viewId;

    // Toggle nav classes
    document.querySelectorAll('.nav-item, .mobile-nav-item').forEach(item => {
      if (item.getAttribute('data-view') === viewId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Toggle view visibility
    document.querySelectorAll('.view-section').forEach(section => {
      if (section.id === `view-${viewId}`) {
        section.classList.add('active');
      } else {
        section.classList.remove('active');
      }
    });

    this.renderAll();
  },

  // Perform All Data Renders
  renderAll() {
    const state = db.load();

    // Trigger visual level up notification if needed
    if (state.levelUpTriggered) {
      alert(`🎉 Level Up! You are now Level ${state.level}! Keep studying to reach Level 10 (Exam Ready)!`);
      state.levelUpTriggered = false;
      db.save(state);
    }
    if (state.newAchievementTriggered) {
      const achievementsMap = {
        'backlog_cleared': 'Backlog Cleared (No Red topics left!)',
        'streak_7': '7-Day Streak (Consistent studying!)',
        'night_owl': 'Night Owl (Studied late after 10 PM!)',
        'comeback_kid': 'Comeback Kid (Cleared 5 backlog topics in a week!)',
        'exam_ready': 'Exam Ready (Reached Level 10!)'
      };
      alert(`🏆 Achievement Unlocked: ${achievementsMap[state.newAchievementTriggered] || state.newAchievementTriggered}!`);
      state.newAchievementTriggered = undefined;
      db.save(state);
    }

    // Render Countdown & Sidebar Countdown
    this.renderCountdown(state.settings.examDate);

    // Render Stats
    this.renderOverallStats(state);

    // Switch view-specific renderings
    if (this.currentView === 'dashboard') {
      this.renderDashboard(state);
    } else if (this.currentView === 'tracker') {
      this.renderSyllabusTracker(state);
    } else if (this.currentView === 'revisions') {
      this.renderRevisionsList(state);
    } else if (this.currentView === 'backlog') {
      this.renderBacklogTracker(state);
    } else if (this.currentView === 'mistakes') {
      this.renderMistakeLog(state);
    } else if (this.currentView === 'flashcards') {
      this.renderFlashcardDeck(state);
    } else if (this.currentView === 'focus') {
      this.renderFocusView(state);
    } else if (this.currentView === 'mocktests') {
      this.renderMockTests(state);
    } else if (this.currentView === 'analytics') {
      this.renderAnalytics(state);
    } else if (this.currentView === 'notes') {
      this.renderNotes(state);
    } else if (this.currentView === 'settings') {
      this.renderSettings(state);
    }
  },

  // Render Exam Countdown Clock (Circular Ring style)
  renderCountdown(examDateStr) {
    const textEl = document.getElementById('countdown-ring-text');
    const descEl = document.getElementById('countdown-date-desc');
    const sidebarEl = document.getElementById('global-exam-countdown');
    const ring = document.getElementById('countdown-ring');

    if (!examDateStr) {
      if (textEl) textEl.textContent = "--d";
      sidebarEl.textContent = "Not Set";
      return;
    }

    const examDate = new Date(examDateStr + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = examDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isOverdue = diffDays < 0;

    let displayStr = '';
    if (isOverdue) {
      displayStr = "Exam Passed";
      sidebarEl.textContent = "Exam Passed";
    } else {
      displayStr = `${diffDays} Days`;
      sidebarEl.textContent = `${diffDays} Days`;
    }

    if (textEl) textEl.textContent = isOverdue ? "0d" : `${diffDays}d`;
    if (descEl) descEl.textContent = `Target: ${examDateStr} (${displayStr})`;

    // Circular Ring offset animation
    if (ring) {
      const radius = 50;
      const circumference = 2 * Math.PI * radius;
      const maxDays = 90; // Scale ring relative to 90 days countdown
      const percent = isOverdue ? 0 : Math.max(0, Math.min(100, (diffDays / maxDays) * 100));
      const offset = circumference - (percent / 100) * circumference;
      ring.style.strokeDasharray = `${circumference} ${circumference}`;
      ring.style.strokeDashoffset = offset;
    }
  },

  // Render Overall Stat Card Values
  renderOverallStats(state) {
    const stats = db.getOverallStats(state.syllabus);
    document.getElementById('stat-syllabus-pct').textContent = `${stats.progressPercent}%`;

    // 21-Day alerts count
    const alerts21 = this.calculate21DayAlerts(state);
    
    // Active backlog count (red topics + overdue revisions)
    const backlogCount = this.calculateBacklogCount(state);
    document.getElementById('stat-backlog-count').textContent = backlogCount;

    // Active revision count today
    const revisionsDueToday = this.getRevisionsDueTodayCount(state);
    document.getElementById('stat-revisions-due').textContent = revisionsDueToday;

    // Exam-readiness score calculation
    // Combinations of: syllabus completion % (weight 0.4) + average self rating confidence % (weight 0.4) + revision recency count (weight 0.2)
    let totalTopics = 0;
    let confidenceSum = 0;
    let revisionCount = 0;
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          totalTopics++;
          confidenceSum += topic.confidence || 1; // 1-5 scale
          if (topic.lastRevised) revisionCount++;
        });
      });
    });

    const averageConfidencePercent = totalTopics > 0 ? ((confidenceSum / totalTopics) / 5) * 100 : 0;
    const revisionRate = totalTopics > 0 ? (revisionCount / totalTopics) * 100 : 0;
    const readinessScore = Math.round(
      (stats.progressPercent * 0.4) + 
      (averageConfidencePercent * 0.4) + 
      (revisionRate * 0.2)
    );
    document.getElementById('stat-readiness-score').textContent = `${readinessScore}%`;
  },

  // Calculate 21-Day Alerts
  calculate21DayAlerts(state) {
    const today = new Date();
    const alerts = [];
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.status !== 'red') {
            const lastDateStr = topic.lastRevised || topic.lastStudied;
            if (lastDateStr) {
              const lastDate = new Date(lastDateStr);
              const diffTime = today - lastDate;
              const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
              if (diffDays >= 21) {
                alerts.push({ paper, chapter, topic, days: diffDays });
              }
            }
          }
        });
      });
    });
    return alerts;
  },

  // Calculate Backlog Count (Red topics + Overdue revisions)
  calculateBacklogCount(state) {
    let count = 0;
    const todayStr = new Date().toISOString().split('T')[0];
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.status === 'red') {
            count++;
          } else if (topic.nextRevisionDue && topic.nextRevisionDue < todayStr) {
            count++;
          }
        });
      });
    });
    return count;
  },

  // Calculate Revisions Due Today Count
  getRevisionsDueTodayCount(state) {
    let count = 0;
    const todayStr = new Date().toISOString().split('T')[0];
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.nextRevisionDue && topic.nextRevisionDue <= todayStr && topic.status !== 'red') {
            count++;
          }
        });
      });
    });
    return count;
  },

  // Render Dashboard
  renderDashboard(state) {
    const welcomeName = state.track === 'ca_foundation' ? 'CA Aspirant' : (state.track === 'computer_science' ? 'CS Aspirant' : 'Student');
    document.getElementById('dashboard-welcome').textContent = `Welcome Back, ${welcomeName}`;

    // Render XP, Level, and Streak details
    const xp = state.xp || 0;
    const level = state.level || 1;
    const streak = state.streak || 0;

    // Display level title based on milestones
    let levelTitle = `Level ${level}: Novice`;
    if (level >= 10) levelTitle = `Level ${level}: Exam Ready 🏆`;
    else if (level >= 7) levelTitle = `Level ${level}: Pro Aspirant`;
    else if (level >= 4) levelTitle = `Level ${level}: Consistent Scholar`;

    document.getElementById('dashboard-level-title').textContent = levelTitle;
    
    const xpMod = xp % 100;
    document.getElementById('dashboard-xp-counter').textContent = `${xpMod} / 100 XP (Total: ${xp})`;
    document.getElementById('dashboard-xp-fill').style.width = `${xpMod}%`;
    document.getElementById('dashboard-streak-counter').textContent = `🔥 ${streak} Days`;

    // Render earned badges
    const badgesContainer = document.getElementById('dashboard-badges-list');
    badgesContainer.innerHTML = '';
    
    const badgesMap = {
      'backlog_cleared': { name: '🛡️ Backlog Shield', desc: 'No Red Topics left' },
      'streak_7': { name: '🔥 Week of Fire', desc: '7+ Days streak' },
      'night_owl': { name: '🦉 Night Owl', desc: 'Studies after 10PM' },
      'comeback_kid': { name: '🦁 Comeback Kid', desc: 'Cleared 5 backlogs in a week' },
      'exam_ready': { name: '🎓 Master Aspirant', desc: 'Reached Level 10!' }
    };

    if (state.achievements && state.achievements.length > 0) {
      state.achievements.forEach(achId => {
        const item = badgesMap[achId];
        if (item) {
          const pill = document.createElement('span');
          pill.className = 'badge';
          pill.style.cssText = 'background:rgba(0, 240, 255, 0.15); border: 1px solid var(--primary); color:white; cursor:pointer;';
          pill.textContent = item.name;
          pill.title = item.desc;
          badgesContainer.appendChild(pill);
        }
      });
    } else {
      badgesContainer.innerHTML = '<span style="font-size:0.8rem; color:var(--text-muted);">No badges unlocked yet. Keep revising!</span>';
    }

    // 21-Day alerts strip rendering
    const alertPanel = document.getElementById('alerts-21day-panel');
    const alertList = document.getElementById('alerts-21day-list');
    const alerts = this.calculate21DayAlerts(state);

    if (alerts.length > 0) {
      alertPanel.style.display = 'block';
      alertList.innerHTML = '';
      alerts.slice(0, 3).forEach(alertItem => {
        const div = document.createElement('div');
        div.className = 'alert-strip';
        div.innerHTML = `
          <div class="alert-strip-left">
            <span>🔴 <strong>${alertItem.topic.name}</strong> has not been revised in <span class="alert-strip-date">${alertItem.days} days</span>.</span>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="ui.openTopicDetailsModal('${alertItem.topic.id}')">Revise Now</button>
        `;
        alertList.appendChild(div);
      });
    } else {
      alertPanel.style.display = 'none';
    }

    // Smart recommendations: Weakest 3 topics based on (confidence score, red status, overdue revisions)
    const weakListContainer = document.getElementById('weak-topic-suggestions');
    weakListContainer.innerHTML = '';
    
    let allTopics = [];
    const todayStr = new Date().toISOString().split('T')[0];
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          let score = 0;
          if (topic.status === 'red') score += 10;
          score += (5 - (topic.confidence || 1)) * 3; // Lower confidence increases priority
          if (topic.nextRevisionDue && topic.nextRevisionDue < todayStr) {
            score += 5; // Overdue revisions prioritised
          }
          allTopics.push({ paper, chapter, topic, score });
        });
      });
    });

    allTopics.sort((a, b) => b.score - a.score);
    const suggestedTopics = allTopics.slice(0, 3);

    if (suggestedTopics.length > 0) {
      suggestedTopics.forEach(item => {
        const div = document.createElement('div');
        div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.02); padding:10px 14px; border-radius:10px; border-left:3px solid var(--primary);';
        
        let subText = 'Reason: ';
        if (item.topic.status === 'red') subText += 'Never Studied';
        else if (item.topic.confidence < 3) subText += `Low confidence (${item.topic.confidence}/5)`;
        else subText += 'Overdue spaced revision';

        div.innerHTML = `
          <div>
            <h4 style="font-size:0.95rem; font-weight:600;">${item.topic.name}</h4>
            <span style="font-size:0.75rem; color:var(--text-muted);">${item.paper.name.split(':')[0]} • ${subText}</span>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="ui.openTopicDetailsModal('${item.topic.id}')">Study</button>
        `;
        weakListContainer.appendChild(div);
      });
    } else {
      weakListContainer.innerHTML = '<span style="font-size:0.9rem; color:var(--text-muted);">Syllabus fully complete and optimized!</span>';
    }

    // Render Syllabus Mastery grid mapping
    this.renderSyllabusMasteryMap(state);

    // Recent activities list
    this.renderDashboardRecentLogs(state);
  },

  // Render Syllabus Mastery Map (Interactive grid dots)
  renderSyllabusMasteryMap(state) {
    const container = document.getElementById('dashboard-syllabus-map');
    container.innerHTML = '';
    
    let hasTopics = false;
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          hasTopics = true;
          const cell = document.createElement('div');
          cell.className = `map-cell ${topic.status}`;
          const statusText = topic.status === 'green' ? 'Mastered' : (topic.status === 'yellow' ? 'Learning' : 'Not Started');
          cell.title = `${chapter.name} → ${topic.name}\nStatus: ${statusText} | Confidence: ${topic.confidence || 1}/5`;
          cell.addEventListener('click', () => {
            this.openTopicDetailsModal(topic.id);
          });
          container.appendChild(cell);
        });
      });
    });

    if (!hasTopics) {
      container.innerHTML = '<span style="grid-column: span 12; color:var(--text-muted); font-size:0.9rem;">Syllabus empty. Please configure your subjects in settings or Syllabus Tracker.</span>';
    }
  },

  // Dashboard logs
  renderDashboardRecentLogs(state) {
    const tbody = document.getElementById('dashboard-recent-logs');
    tbody.innerHTML = '';

    const list = [...state.logs].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; color:var(--text-muted); padding:30px 0;">
            No study sessions logged yet. Log your first study session to get going!
          </td>
        </tr>`;
      return;
    }

    list.forEach(log => {
      const tr = document.createElement('tr');
      const found = db.findTopic(state.syllabus, log.topicId);
      const subjectName = found ? found.paper.name.split(':')[0] : 'Syllabus';
      const topicName = found ? found.topic.name : 'Unknown Topic';

      tr.innerHTML = `
        <td style="color:var(--primary); font-weight:600;">${log.date}</td>
        <td>
          <div style="font-weight:600;">${topicName}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">${subjectName}</div>
        </td>
        <td>${log.durationMinutes} mins</td>
        <td style="color:var(--text-muted); font-size:0.85rem; max-width:250px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
          ${log.notes || '—'}
        </td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="ui.deleteLog('${log.id}')" style="color:var(--status-red); border-color:transparent; background:transparent;">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  // ================= SYLLABUS TRACKER VIEW RENDER =================
  renderSyllabusTracker(state) {
    // Render custom syllabus actions if Custom track
    const actionsContainer = document.getElementById('custom-track-syllabus-actions');
    actionsContainer.innerHTML = '';
    
    if (state.track !== 'ca_foundation' && state.track !== 'computer_science') {
      const addSubjectBtn = document.createElement('button');
      addSubjectBtn.className = 'btn btn-secondary btn-sm';
      addSubjectBtn.innerHTML = '✏️ + Add Subject';
      addSubjectBtn.onclick = () => this.addNewSubjectPrompt();
      actionsContainer.appendChild(addSubjectBtn);
    }

    // Render Tabs
    const tabsContainer = document.getElementById('tracker-paper-tabs');
    tabsContainer.innerHTML = '';

    if (!state.syllabus || state.syllabus.length === 0) {
      tabsContainer.innerHTML = '<span style="color:var(--text-muted); font-size:0.9rem; padding:10px 0;">No subjects added. Add a subject to start customizing your syllabus track!</span>';
      document.getElementById('tab-subject-title').textContent = 'Empty Tracker';
      document.getElementById('tab-subject-progress-pct').textContent = '0%';
      document.getElementById('tracker-chapter-accordions').innerHTML = '';
      return;
    }

    // Ensure selected tab is valid
    if (!state.syllabus.find(p => p.id === this.selectedPaperTab)) {
      this.selectedPaperTab = state.syllabus[0].id;
    }

    state.syllabus.forEach(paper => {
      const tab = document.createElement('div');
      tab.className = `paper-tab ${this.selectedPaperTab === paper.id ? 'active' : ''}`;
      // Just paper name split
      tab.textContent = paper.name.split(':')[0];
      tab.addEventListener('click', () => {
        this.selectedPaperTab = paper.id;
        this.renderSyllabusTracker(state);
      });
      tabsContainer.appendChild(tab);
    });

    const currentPaper = state.syllabus.find(p => p.id === this.selectedPaperTab);
    const stats = db.getPaperStats(currentPaper);

    // Subject title header with inline Edit/Delete buttons if custom track
    let subjectHeaderHtml = currentPaper.name;
    if (state.track !== 'ca_foundation' && state.track !== 'computer_science') {
      subjectHeaderHtml = `
        <span id="display-subject-title-text">${currentPaper.name}</span>
        <button class="btn btn-secondary btn-sm" style="padding:4px 8px; margin-left:12px; font-size:0.75rem;" onclick="ui.renameSubjectPrompt('${currentPaper.id}')">Rename</button>
        <button class="btn btn-danger btn-sm" style="padding:4px 8px; font-size:0.75rem;" onclick="ui.deleteSubjectPrompt('${currentPaper.id}')">Delete</button>
      `;
    }
    document.getElementById('tab-subject-title').innerHTML = subjectHeaderHtml;
    document.getElementById('tab-subject-progress-pct').textContent = `${stats.progressPercent}%`;

    // Render Chapters Accordions
    const accordionsContainer = document.getElementById('tracker-chapter-accordions');
    accordionsContainer.innerHTML = '';

    // If custom track, add a button to add chapters
    if (state.track !== 'ca_foundation' && state.track !== 'computer_science') {
      const addChDiv = document.createElement('div');
      addChDiv.style.cssText = 'margin-bottom:20px; display:flex; justify-content:flex-start;';
      addChDiv.innerHTML = `<button class="btn btn-primary btn-sm" onclick="ui.addNewChapterPrompt('${currentPaper.id}')">+ Add Chapter</button>`;
      accordionsContainer.appendChild(addChDiv);
    }

    if (currentPaper.chapters.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.cssText = 'text-align:center; padding:40px 0; color:var(--text-muted); font-size:0.95rem;';
      emptyMsg.textContent = 'No chapters added to this subject yet.';
      accordionsContainer.appendChild(emptyMsg);
      return;
    }

    currentPaper.chapters.forEach(chapter => {
      const chapterStatus = db.calculateChapterStatus(chapter.topics);
      const acc = document.createElement('div');
      acc.id = `accordion-${chapter.id}`;
      acc.className = 'chapter-accordion';

      // Options to rename/delete chapter if custom track
      let chapterActionsHtml = '';
      if (state.track !== 'ca_foundation' && state.track !== 'computer_science') {
        chapterActionsHtml = `
          <button class="btn btn-secondary btn-sm" style="padding:2px 6px; font-size:0.7rem; border-color:transparent; background:transparent;" onclick="event.stopPropagation(); ui.renameChapterPrompt('${currentPaper.id}', '${chapter.id}')">Rename</button>
          <button class="btn btn-secondary btn-sm" style="padding:2px 6px; font-size:0.7rem; border-color:transparent; background:transparent; color:var(--status-red);" onclick="event.stopPropagation(); ui.deleteChapterPrompt('${currentPaper.id}', '${chapter.id}')">Delete</button>
        `;
      }

      acc.innerHTML = `
        <div class="chapter-accordion-header" onclick="ui.toggleAccordion('${chapter.id}')">
          <div class="chapter-header-left">
            <div class="chapter-status-indicator ${chapterStatus}"></div>
            <span class="chapter-title">${chapter.name}</span>
            ${chapterActionsHtml}
          </div>
          <div class="chapter-header-right">
            <span class="chapter-count">${chapter.topics.length} topics</span>
            <svg class="chapter-chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" style="width:16px; height:16px;">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
        <div class="chapter-accordion-body">
          <table class="topic-list-table">
            <thead>
              <tr>
                <th>Topic / Concept</th>
                <th>Next Revision</th>
                <th style="width:120px; text-align:center;">Confidence</th>
                <th style="width: 140px; text-align: center;">Mastery Status</th>
                <th style="width: 80px; text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody id="topic-rows-${chapter.id}">
              <!-- Topics injected here -->
            </tbody>
          </table>
          <div style="margin-top:16px; display:flex; justify-content:flex-end;">
            <button class="btn btn-secondary btn-sm" onclick="ui.openAddTopicDialog('${currentPaper.id}', '${chapter.id}')">+ Add Topic</button>
          </div>
        </div>
      `;

      accordionsContainer.appendChild(acc);
      
      const tbody = acc.querySelector('tbody');
      chapter.topics.forEach(topic => {
        const tr = document.createElement('tr');
        tr.className = 'topic-row';

        const todayStr = new Date().toISOString().split('T')[0];
        let revisionInfo = 'Not Scheduled';
        if (topic.nextRevisionDue) {
          const isOverdue = topic.nextRevisionDue < todayStr;
          revisionInfo = `<span style="color:${isOverdue ? 'var(--overdue-color)' : 'var(--text-muted)'}; font-weight:${isOverdue ? '700' : 'normal'};">
            ${topic.nextRevisionDue} ${isOverdue ? '⚠️' : ''}
          </span>`;
        }

        // Render confidence stars display
        let starsHtml = `<div class="stars-selector">`;
        const currentConf = topic.confidence || 1;
        for (let s = 1; s <= 5; s++) {
          starsHtml += `<span style="color:${s <= currentConf ? 'var(--status-yellow)' : 'var(--text-muted)'}; font-size:1rem;">★</span>`;
        }
        starsHtml += `</div>`;

        tr.innerHTML = `
          <td class="topic-cell topic-cell-name" onclick="ui.openTopicDetailsModal('${topic.id}')">
            ${topic.name}
            ${topic.notes ? `<span style="font-size:0.75rem; color:var(--text-muted); margin-left:6px;">📝</span>` : ''}
          </td>
          <td class="topic-cell" style="font-size:0.85rem;">${revisionInfo}</td>
          <td class="topic-cell" style="text-align: center;">${starsHtml}</td>
          <td class="topic-cell" style="text-align: center;">
            <div class="status-btn-group" style="justify-content: center;">
              <button class="status-badge-btn red ${topic.status === 'red' ? 'active' : ''}" onclick="ui.changeTopicStatus('${topic.id}', 'red')">R</button>
              <button class="status-badge-btn yellow ${topic.status === 'yellow' ? 'active' : ''}" onclick="ui.changeTopicStatus('${topic.id}', 'yellow')">Y</button>
              <button class="status-badge-btn green ${topic.status === 'green' ? 'active' : ''}" onclick="ui.changeTopicStatus('${topic.id}', 'green')">G</button>
            </div>
          </td>
          <td class="topic-cell" style="text-align: right;">
            <button class="btn btn-secondary btn-sm" onclick="ui.deleteCustomTopic('${topic.id}')" style="padding:4px 8px; color:var(--status-red); border-color:transparent; background:transparent;">Delete</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    });
  },

  // Custom Syllabus actions triggers
  addNewSubjectPrompt() {
    const name = prompt("Enter new subject name:");
    if (name && name.trim()) {
      db.addPaper(name.trim());
      this.renderAll();
    }
  },
  renameSubjectPrompt(paperId) {
    const name = prompt("Enter new subject name:");
    if (name && name.trim()) {
      db.editPaperName(paperId, name.trim());
      this.renderAll();
    }
  },
  deleteSubjectPrompt(paperId) {
    if (confirm("Are you sure you want to delete this subject and all its chapters?")) {
      db.deletePaper(paperId);
      this.renderAll();
    }
  },
  addNewChapterPrompt(paperId) {
    const name = prompt("Enter new chapter name:");
    if (name && name.trim()) {
      db.addChapter(paperId, name.trim());
      this.renderAll();
    }
  },
  renameChapterPrompt(paperId, chapterId) {
    const name = prompt("Enter new chapter name:");
    if (name && name.trim()) {
      db.editChapterName(paperId, chapterId, name.trim());
      this.renderAll();
    }
  },
  deleteChapterPrompt(paperId, chapterId) {
    if (confirm("Are you sure you want to delete this chapter and all its topics?")) {
      db.deleteChapter(paperId, chapterId);
      this.renderAll();
    }
  },

  toggleAccordion(chapterId) {
    const acc = document.getElementById(`accordion-${chapterId}`);
    if (!acc) return;
    acc.classList.toggle('open');
    const body = acc.querySelector('.chapter-accordion-body');
    if (acc.classList.contains('open')) {
      body.style.maxHeight = body.scrollHeight + 100 + "px";
    } else {
      body.style.maxHeight = "0";
    }
  },

  deleteLog(logId) {
    if (confirm("Are you sure you want to delete this study log entry?")) {
      db.deleteStudyLog(logId);
      this.renderAll();
    }
  },

  changeTopicStatus(topicId, status) {
    db.updateTopic(topicId, { status });
    this.renderAll();
  },

  openAddTopicDialog(paperId, chapterId) {
    const name = prompt("Enter the name of the new topic:");
    if (name && name.trim()) {
      db.addTopic(paperId, chapterId, name.trim());
      this.renderAll();
    }
  },

  deleteCustomTopic(topicId) {
    if (confirm("Are you sure you want to delete this topic from syllabus?")) {
      db.deleteTopic(topicId);
      this.renderAll();
    }
  },

  // ================= REVISIONS LIST VIEW RENDER =================
  renderRevisionsList(state) {
    const container = document.getElementById('revisions-list');
    container.innerHTML = '';

    const todayStr = new Date().toISOString().split('T')[0];
    let items = [];

    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.nextRevisionDue && topic.nextRevisionDue <= todayStr && topic.status !== 'red') {
            items.push({ paper, chapter, topic });
          }
        });
      });
    });

    items.sort((a, b) => new Date(a.topic.nextRevisionDue) - new Date(b.topic.nextRevisionDue));

    if (items.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px 0; color:var(--text-muted);">
          <div style="font-size:3rem; margin-bottom:12px;">🎉</div>
          <h3>You are fully caught up!</h3>
          <p style="margin-top:6px; font-size:0.9rem;">There are no revisions due today.</p>
        </div>`;
      return;
    }

    items.forEach(item => {
      const card = document.createElement('div');
      const isOverdue = item.topic.nextRevisionDue < todayStr;

      card.className = `revision-item ${isOverdue ? 'overdue' : ''}`;

      card.innerHTML = `
        <div class="revision-item-main">
          <span class="revision-item-title">${item.topic.name}</span>
          <div class="revision-item-meta">
            <span style="color:var(--primary); font-weight:600;">${item.paper.name.split(':')[0]}</span>
            <span>•</span>
            <span class="badge badge-revision-level">Level ${item.topic.revisionLevel}</span>
            ${isOverdue ? `<span class="badge badge-overdue">Overdue: ${item.topic.nextRevisionDue}</span>` : `<span class="badge badge-revision-level">Due Today</span>`}
          </div>
        </div>
        <div>
          <button class="btn btn-primary btn-sm" onclick="ui.promptMarkAsRevised('${item.topic.id}')">Mark Revised</button>
        </div>
      `;
      container.appendChild(card);
    });
  },

  // Open stars confidence dialog on Mark Revised
  promptMarkAsRevised(topicId) {
    document.getElementById('rev-completed-topic-id').value = topicId;
    
    // Default confidence stars to 3
    this.setRevConfidence(3);
    this.openModal('modal-revision-complete');
  },

  setRevConfidence(value) {
    this.tempRevConfidence = value;
    const stars = document.querySelectorAll('#rev-completed-stars .star-btn');
    stars.forEach(s => {
      const val = parseInt(s.getAttribute('data-value'), 10);
      s.style.color = val <= value ? 'var(--status-yellow)' : 'var(--text-muted)';
    });
  },

  submitRevisionStars() {
    const topicId = document.getElementById('rev-completed-topic-id').value;
    const confidence = this.tempRevConfidence || 3;
    const upgradeStatus = document.getElementById('rev-completed-status').value;

    db.markTopicRevised(topicId, confidence, upgradeStatus);
    this.closeModal('modal-revision-complete');
    this.renderAll();
  },

  // ================= BACKLOG TRACKER RENDER =================
  renderBacklogTracker(state) {
    const listContainer = document.getElementById('backlog-items-list');
    listContainer.innerHTML = '';

    const todayStr = new Date().toISOString().split('T')[0];
    let backlogItems = [];

    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          let isOverdue = false;
          let daysCount = 0;
          
          if (topic.status === 'red') {
            backlogItems.push({ paper, chapter, topic, type: 'never_studied', days: 999 });
          } else if (topic.nextRevisionDue && topic.nextRevisionDue < todayStr) {
            const due = new Date(topic.nextRevisionDue);
            const today = new Date();
            daysCount = Math.floor((today - due) / (1000 * 60 * 60 * 24));
            backlogItems.push({ paper, chapter, topic, type: 'overdue_revision', days: daysCount });
          }
        });
      });
    });

    // Sort by priority (overdue count, then red topics)
    backlogItems.sort((a, b) => b.days - a.days);

    if (backlogItems.length === 0) {
      listContainer.innerHTML = `
        <div style="text-align:center; padding:48px 0; color:var(--text-muted);">
          <h3>🎉 No Backlogs!</h3>
          <p style="margin-top:6px;">Your schedule is perfectly clean.</p>
        </div>`;
      return;
    }

    backlogItems.forEach(item => {
      const div = document.createElement('div');
      div.className = `revision-item ${item.type === 'overdue_revision' ? 'overdue' : ''}`;
      
      let badgeHtml = item.type === 'never_studied' 
        ? `<span class="badge" style="background:rgba(255, 56, 96, 0.15); color:var(--status-red);">Never Studied</span>`
        : `<span class="badge" style="background:rgba(255, 221, 87, 0.15); color:var(--status-yellow);">Overdue ${item.days} days</span>`;

      div.innerHTML = `
        <div class="revision-item-main">
          <span class="revision-item-title">${item.topic.name}</span>
          <div class="revision-item-meta">
            <span style="color:var(--primary); font-weight:600;">${item.paper.name.split(':')[0]}</span>
            <span>•</span>
            ${badgeHtml}
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-secondary btn-sm" onclick="ui.startBacklogTopic('${item.topic.id}')">Start</button>
          <button class="btn btn-primary btn-sm" onclick="ui.promptMarkAsRevised('${item.topic.id}')">Revised</button>
        </div>
      `;
      listContainer.appendChild(div);
    });
  },

  startBacklogTopic(topicId) {
    db.updateTopic(topicId, { status: 'yellow' });
    this.renderAll();
  },

  // ================= MISTAKE LOG VIEW RENDER =================
  renderMistakeLog(state) {
    const listContainer = document.getElementById('mistakes-log-tbody');
    listContainer.innerHTML = '';

    const list = [...state.errorLog].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Reasons counting for summary graph
    const counts = { silly: 0, concept_gap: 0, time_out: 0, misread: 0 };
    list.forEach(m => {
      if (counts[m.reasonTag] !== undefined) {
        counts[m.reasonTag]++;
      }
    });

    const total = list.length || 1;
    const reasonsMap = {
      silly: { label: 'Silly Mistake', color: 'var(--primary)' },
      concept_gap: { label: 'Concept Gap', color: 'var(--secondary)' },
      time_out: { label: 'Ran Out of Time', color: 'var(--status-yellow)' },
      misread: { label: 'Misread Question', color: 'var(--status-red)' }
    };

    // Render Breakdown Summary Bars
    const summaryContainer = document.getElementById('mistake-reasons-summary');
    summaryContainer.innerHTML = '';

    Object.keys(counts).forEach(tag => {
      const count = counts[tag];
      const pct = Math.round((count / total) * 100);
      const bar = document.createElement('div');
      bar.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:4px;">
          <span>${reasonsMap[tag].label}</span>
          <span style="font-weight:700;">${count} (${pct}%)</span>
        </div>
        <div style="width:100%; height:6px; background:rgba(255,255,255,0.05); border-radius:3px; overflow:hidden; margin-bottom:10px;">
          <div style="width:${pct}%; height:100%; background:${reasonsMap[tag].color}; border-radius:3px;"></div>
        </div>
      `;
      summaryContainer.appendChild(bar);
    });

    if (list.length === 0) {
      listContainer.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; color:var(--text-muted); padding:30px 0;">
            No mistakes logged yet. Track your practice failures here to see patterns!
          </td>
        </tr>`;
      return;
    }

    list.forEach(mistake => {
      const found = db.findTopic(state.syllabus, mistake.topicId);
      const topicName = found ? found.topic.name : 'Unknown Topic';
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <input type="checkbox" ${mistake.resolved ? 'checked' : ''} onchange="ui.toggleResolveMistake('${mistake.id}', this.checked)">
        </td>
        <td>
          <strong>${topicName}</strong>
        </td>
        <td>
          <div style="font-size:0.9rem;">${mistake.questionDetails}</div>
          ${mistake.notes ? `<div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">💡 ${mistake.notes}</div>` : ''}
        </td>
        <td>
          <span class="badge" style="background:rgba(255,255,255,0.05); border:1px solid ${reasonsMap[mistake.reasonTag]?.color || '#fff'}; color:#fff;">
            ${reasonsMap[mistake.reasonTag]?.label || mistake.reasonTag}
          </span>
        </td>
        <td>
          <button class="btn btn-secondary btn-sm" style="color:var(--status-red); border-color:transparent; background:transparent;" onclick="ui.deleteMistake('${mistake.id}')">Delete</button>
        </td>
      `;
      listContainer.appendChild(tr);
    });
  },

  openMistakeModal() {
    this.syncSyllabusDropdowns('mistake-paper-select', 'mistake-chapter-select', 'mistake-topic-select');
    this.openModal('modal-mistake-edit');
  },

  saveMistake() {
    const paperId = document.getElementById('mistake-paper-select').value;
    const chapterId = document.getElementById('mistake-chapter-select').value;
    const topicId = document.getElementById('mistake-topic-select').value;
    const question = document.getElementById('mistake-question').value;
    const tag = document.getElementById('mistake-reason-tag').value;
    const notes = document.getElementById('mistake-notes').value;

    if (!topicId || !question.trim()) {
      alert("Please select a topic and enter the question details.");
      return;
    }

    db.addMistake(paperId, chapterId, topicId, question.trim(), tag, notes.trim());
    this.closeModal('modal-mistake-edit');
    this.renderAll();
  },

  toggleResolveMistake(mistakeId, resolved) {
    db.resolveMistake(mistakeId, resolved);
    this.renderAll();
  },

  deleteMistake(mistakeId) {
    if (confirm("Delete this mistake log entry?")) {
      db.deleteMistake(mistakeId);
      this.renderAll();
    }
  },

  // ================= QUIZ & FLASHCARDS RENDER =================
  renderFlashcardDeck(state) {
    const deck = document.getElementById('flashcards-deck-grid');
    deck.innerHTML = '';

    if (!state.flashcards || state.flashcards.length === 0) {
      deck.innerHTML = '<span style="grid-column: span 12; text-align:center; color:var(--text-muted); padding:30px 0;">No flashcards created yet. Click Add Flashcard or Auto-generate with AI to begin!</span>';
      return;
    }

    state.flashcards.forEach(card => {
      const found = db.findTopic(state.syllabus, card.topicId);
      const topicName = found ? found.topic.name : 'Syllabus';

      const div = document.createElement('div');
      div.className = 'glass-card';
      div.style.cssText = 'padding:16px; min-height:160px; display:flex; flex-direction:column; justify-content:space-between;';
      div.innerHTML = `
        <div>
          <span style="font-size:0.7rem; color:var(--primary); text-transform:uppercase; font-weight:700;">${topicName}</span>
          <h4 style="font-size:1rem; font-weight:600; margin-top:8px;">Q: ${card.question}</h4>
          <p style="font-size:0.85rem; color:var(--text-muted); margin-top:6px;">A: ${card.answer}</p>
        </div>
        <div style="text-align:right; margin-top:10px;">
          <button class="btn btn-secondary btn-sm" style="color:var(--status-red); border:none; background:transparent;" onclick="ui.deleteFlashcard('${card.id}')">Delete</button>
        </div>
      `;
      deck.appendChild(div);
    });
  },

  openFlashcardModal() {
    this.populateTopicSelection('fc-topic-select');
    document.getElementById('fc-question').value = '';
    document.getElementById('fc-answer').value = '';
    this.openModal('modal-flashcard-edit');
  },

  saveFlashcard() {
    const topicId = document.getElementById('fc-topic-select').value;
    const question = document.getElementById('fc-question').value;
    const answer = document.getElementById('fc-answer').value;

    if (!topicId || !question.trim() || !answer.trim()) {
      alert("Please fill all details.");
      return;
    }

    db.addFlashcard(topicId, question.trim(), answer.trim(), 'user');
    this.closeModal('modal-flashcard-edit');
    this.renderAll();
  },

  deleteFlashcard(cardId) {
    if (confirm("Delete this flashcard?")) {
      db.deleteFlashcard(cardId);
      this.renderAll();
    }
  },

  // Tinder Swiper Quiz Mode Controller
  startQuizMode() {
    const state = db.load();
    if (!state.flashcards || state.flashcards.length === 0) {
      alert("You need to add or generate flashcards first before starting Quiz Mode!");
      return;
    }

    this.activeQuizDeck = [...state.flashcards].sort(() => Math.random() - 0.5);
    this.activeQuizIndex = 0;
    this.activeQuizFlipped = false;
    
    document.getElementById('quiz-swiper-overlay').style.display = 'block';
    this.renderNextQuizCard();
  },

  renderNextQuizCard() {
    if (this.activeQuizIndex >= this.activeQuizDeck.length) {
      alert(`🎉 Quiz Finished! You completed all ${this.activeQuizDeck.length} flashcards in this deck.`);
      document.getElementById('quiz-swiper-overlay').style.display = 'none';
      return;
    }

    const card = this.activeQuizDeck[this.activeQuizIndex];
    const state = db.load();
    const found = db.findTopic(state.syllabus, card.topicId);
    
    document.getElementById('quiz-card-topic-title').textContent = found ? found.topic.name : 'General Quiz';
    document.getElementById('quiz-card-question').textContent = card.question;
    document.getElementById('quiz-card-answer').textContent = card.answer;
    
    // reset flipped classes
    const cardEl = document.getElementById('active-quiz-card');
    cardEl.classList.remove('flipped');
    this.activeQuizFlipped = false;
  },

  flipQuizCard() {
    const cardEl = document.getElementById('active-quiz-card');
    cardEl.classList.toggle('flipped');
    this.activeQuizFlipped = !this.activeQuizFlipped;
  },

  handleQuizSwipe(knewIt) {
    const card = this.activeQuizDeck[this.activeQuizIndex];
    
    if (knewIt) {
      // Knew it -> Add XP
      db.addXp(db.load(), 10);
    } else {
      // Forgot -> Add revision alert / push revision dates sooner
      const state = db.load();
      const found = db.findTopic(state.syllabus, card.topicId);
      if (found) {
        found.topic.revisionLevel = 1;
        found.topic.nextRevisionDue = new Date().toISOString().split('T')[0];
        db.save(state);
      }
    }

    this.activeQuizIndex++;
    this.renderNextQuizCard();
    this.renderAll();
  },

  // ================= FOCUS VIEW RENDER =================
  renderFocusView(state) {
    this.populateTopicSelection('focus-topic-select');
  },

  // Focus Timer Logic
  toggleFocusTimer() {
    if (this.isFocusRunning) {
      // Pause
      clearInterval(this.activeFocusTimer);
      this.isFocusRunning = false;
      document.getElementById('btn-focus-start').textContent = 'Resume';
    } else {
      const topicId = document.getElementById('focus-topic-select').value;
      if (!topicId) {
        alert("Please select a topic to study before starting Focus Mode.");
        return;
      }

      this.isFocusRunning = true;
      document.getElementById('btn-focus-start').textContent = 'Pause';

      this.activeFocusTimer = setInterval(() => {
        if (this.focusSecsRemaining === 0) {
          if (this.focusMinsRemaining === 0) {
            // Timer complete!
            clearInterval(this.activeFocusTimer);
            this.isFocusRunning = false;
            this.completeFocusSession();
            return;
          } else {
            this.focusMinsRemaining--;
            this.focusSecsRemaining = 59;
          }
        } else {
          this.focusSecsRemaining--;
        }
        this.updateFocusClockDisplay();
      }, 1000);
    }
  },

  completeFocusSession() {
    const topicId = document.getElementById('focus-topic-select').value;
    db.addFocusSession(topicId, 25); // log 25m Focus
    
    const state = db.load();
    if (state.settings.notificationsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification("⏱ Focus Session Complete!", {
        body: "Great job staying focused for 25 minutes! Take a short break, then continue.",
        icon: "icon-192.png"
      });
    }

    alert("⏱ Focus session complete! Great job staying focused. Gained XP.");
    this.resetFocusTimer();
    this.renderAll();
  },

  resetFocusTimer() {
    clearInterval(this.activeFocusTimer);
    this.isFocusRunning = false;
    this.focusMinsRemaining = 25;
    this.focusSecsRemaining = 0;
    this.updateFocusClockDisplay();
    document.getElementById('btn-focus-start').textContent = 'Start session';
  },

  updateFocusClockDisplay() {
    const minsStr = this.focusMinsRemaining.toString().padStart(2, '0');
    const secsStr = this.focusSecsRemaining.toString().padStart(2, '0');
    document.getElementById('focus-timer-clock').textContent = `${minsStr}:${secsStr}`;
  },

  // ================= MOCK TESTS VIEW RENDER =================
  renderMockTests(state) {
    const container = document.getElementById('mock-tests-list');
    container.innerHTML = '';

    const list = [...state.mockTests].sort((a, b) => new Date(b.date) - new Date(a.date));

    if (list.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:48px 0; color:var(--text-muted);">
          No mock tests logged yet. Take a simulated exam and log the score above to pinpoint weak areas!
        </div>`;
      return;
    }

    list.forEach(test => {
      const paperName = state.syllabus.find(p => p.id === test.paperId)?.name || 'Subject';
      const pct = Math.round((test.obtainedMarks / test.totalMarks) * 100);

      const div = document.createElement('div');
      div.className = 'mock-test-item';

      let breakdownHtml = '';
      if (test.topicPerformance && Object.keys(test.topicPerformance).length > 0) {
        breakdownHtml = `<div class="topic-perf-pills" style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">`;
        Object.keys(test.topicPerformance).forEach(topicId => {
          const perf = test.topicPerformance[topicId];
          const found = db.findTopic(state.syllabus, topicId);
          if (found) {
            let badgeClass = 'badge-weak';
            if (perf === 'strong') badgeClass = 'badge-strong';
            else if (perf === 'moderate') badgeClass = 'badge-moderate';

            breakdownHtml += `<span class="badge ${badgeClass}" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.1); padding:2px 6px; font-size:0.75rem; border-radius:4px;">${found.topic.name}: ${perf}</span>`;
          }
        });
        breakdownHtml += `</div>`;
      }

      div.className = 'glass-card';
      div.style.cssText = 'margin-bottom:16px; padding:20px;';
      div.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
          <div>
            <h4 style="font-size:1.15rem; font-weight:700; color:#fff;">${test.title}</h4>
            <span style="font-size:0.8rem; color:var(--primary); font-weight:600;">${paperName}</span>
          </div>
          <div style="font-size:1.4rem; font-weight:800; color:#fff; display:flex; align-items:baseline; gap:4px;">
            ${test.obtainedMarks}<span style="font-size:0.85rem; color:var(--text-muted); font-weight:400;">/${test.totalMarks}</span>
            <span style="margin-left:12px; color:${pct >= 50 ? 'var(--status-green)' : 'var(--status-red)'}; font-weight:800;">${pct}%</span>
          </div>
        </div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:6px;">Logged Date: ${test.date}</div>
        ${test.notes ? `<div style="font-size:0.85rem; color:var(--text-muted); margin-top:8px; line-height:1.4;">📝 <strong>Feedback:</strong> ${test.notes}</div>` : ''}
        ${breakdownHtml}
        <div style="text-align:right; margin-top:14px;">
          <button class="btn btn-secondary btn-sm" style="color:var(--status-red); border-color:transparent; background:transparent;" onclick="ui.deleteMockTest('${test.id}')">Delete Entry</button>
        </div>
      `;
      container.appendChild(div);
    });
  },

  deleteMockTest(testId) {
    if (confirm("Delete this mock test score entry?")) {
      db.deleteMockTest(testId);
      this.renderAll();
    }
  },

  // Timed Simulator Logic
  startMockSimulator() {
    const state = db.load();
    if (!state.syllabus || state.syllabus.length === 0) {
      alert("Please add subjects before simulating exams.");
      return;
    }

    const selectHtml = state.syllabus.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    const simSetupModal = document.createElement('div');
    simSetupModal.id = 'temp-sim-setup-modal';
    simSetupModal.className = 'modal-overlay open';
    simSetupModal.innerHTML = `
      <div class="modal-card" style="max-width:400px;">
        <div class="modal-header"><h3>Mock Test Simulator Setup</h3></div>
        <div class="modal-body">
          <div class="form-group">
            <label>Choose Exam Subject</label>
            <select id="sim-subject" class="form-control">${selectHtml}</select>
          </div>
          <div class="form-group">
            <label>Test Duration (Minutes)</label>
            <input type="number" id="sim-duration" class="form-control" value="60">
          </div>
          <div class="form-group">
            <label>Total Questions</label>
            <input type="number" id="sim-questions" class="form-control" value="50">
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" onclick="document.getElementById('temp-sim-setup-modal').remove()">Cancel</button>
          <button class="btn btn-primary" onclick="ui.launchMockSimulator()">Launch Test</button>
        </div>
      </div>
    `;
    document.body.appendChild(simSetupModal);
  },

  launchMockSimulator() {
    const paperId = document.getElementById('sim-subject').value;
    const mins = parseInt(document.getElementById('sim-duration').value, 10) || 60;
    const questions = parseInt(document.getElementById('sim-questions').value, 10) || 50;

    const state = db.load();
    const paper = state.syllabus.find(p => p.id === paperId);

    document.getElementById('temp-sim-setup-modal').remove();

    // Show simulation countdown
    this.activeMockExamPaperId = paperId;
    this.activeMockExamTitle = `Simulated Timed Exam: ${paper.name.split(':')[0]} (${questions} Questions)`;
    this.mockExamTimeRemaining = mins * 60;

    document.getElementById('mock-simulator-panel').style.display = 'block';
    document.getElementById('simulator-paper-title').textContent = this.activeMockExamTitle;
    document.getElementById('simulator-question-count').textContent = `Total Questions: ${questions} | Duration: ${mins}m | Negative Marks applied: 0.25`;

    this.mockExamTimerInterval = setInterval(() => {
      this.mockExamTimeRemaining--;
      if (this.mockExamTimeRemaining <= 0) {
        clearInterval(this.mockExamTimerInterval);
        alert("⏱ Time is up! Submitting Mock Test simulator score.");
        this.stopMockSimulator(true);
      } else {
        const m = Math.floor(this.mockExamTimeRemaining / 60).toString().padStart(2, '0');
        const s = (this.mockExamTimeRemaining % 60).toString().padStart(2, '0');
        document.getElementById('simulator-timer').textContent = `${m}:${s}`;
      }
    }, 1000);
  },

  stopMockSimulator(submit) {
    clearInterval(this.mockExamTimerInterval);
    document.getElementById('mock-simulator-panel').style.display = 'none';

    if (submit) {
      const correct = parseInt(prompt("How many questions did you answer CORRECTLY?"), 10) || 0;
      const incorrect = parseInt(prompt("How many questions did you answer INCORRECTLY (with 0.25 negative marks)?"), 10) || 0;
      
      const totalMarks = correct + incorrect;
      const finalMarks = correct - (incorrect * 0.25);

      // Open mock test details form but prefilled
      this.openMockTestModal();
      document.getElementById('mock-title').value = this.activeMockExamTitle;
      document.getElementById('mock-paper-select').value = this.activeMockExamPaperId;
      document.getElementById('mock-obtained').value = Math.max(0, finalMarks);
      document.getElementById('mock-total').value = totalMarks || 100;
      document.getElementById('mock-notes').value = `Simulation completed in Focus Mode. Correct: ${correct}, Errors: ${incorrect}`;
      this.syncMockTopicBreakdown();
    }
  },

  // ================= PERFORMANCE & ANALYTICS VIEW RENDER =================
  renderAnalytics(state) {
    // Streaks and summary tags
    const streak = db.getStreak(state.logs);
    
    // 1. Heatmap rendering
    this.renderHeatmap(state.logs);

    // 2. Mastery level bars
    this.renderMasteryChart(state.syllabus);

    // 3. Study hours bar chart
    this.renderHoursChart(state.logs, state.syllabus);

    // 4. Personalized Insights: Best time of day and most neglected subject
    const bestStudyText = document.getElementById('analytics-best-study-time');
    const neglectedText = document.getElementById('analytics-neglected-subject');

    // Hour distribution calculation
    const hourCounts = Array(24).fill(0);
    state.logs.forEach(log => {
      // Since logs contain base dates, we check log.id timestamp (which has hours details)
      const ts = parseInt(log.id.split('-')[1], 10);
      if (ts) {
        const hr = new Date(ts).getHours();
        hourCounts[hr] += log.durationMinutes;
      }
    });

    let bestHour = -1;
    let maxHourMins = 0;
    hourCounts.forEach((mins, h) => {
      if (mins > maxHourMins) {
        maxHourMins = mins;
        bestHour = h;
      }
    });

    if (bestHour !== -1) {
      let timeLabel = bestHour >= 12 ? (bestHour === 12 ? '12 PM' : `${bestHour - 12} PM`) : (bestHour === 0 ? '12 AM' : `${bestHour} AM`);
      bestStudyText.innerHTML = `Your peak concentration occurs around <strong>${timeLabel}</strong>, with a total of ${Math.round(maxHourMins / 60)} hours logged study. try scheduling complex mock topics at this window!`;
    } else {
      bestStudyText.textContent = 'Not enough study logs yet. Complete focus sessions and logs to calibrate concentration times!';
    }

    // Most neglected subject (subject with lowest progress/mastery or zero hours studied)
    let neglectedPaper = null;
    let minProgress = 101;
    state.syllabus.forEach(paper => {
      const stats = db.getPaperStats(paper);
      if (stats.progressPercent < minProgress) {
        minProgress = stats.progressPercent;
        neglectedPaper = paper;
      }
    });

    if (neglectedPaper) {
      neglectedText.innerHTML = `Subject <strong>"${neglectedPaper.name}"</strong> is currently lagging at just <strong>${minProgress}% progress</strong>. Spend your next study block on this subject to clear the backlog!`;
    } else {
      neglectedText.textContent = 'All subjects are perfectly balanced!';
    }
  },

  // Heatmap rendering
  renderHeatmap(logs) {
    const grid = document.getElementById('heatmap-grid-element');
    grid.innerHTML = '';

    const dailyMinsMap = {};
    logs.forEach(log => {
      dailyMinsMap[log.date] = (dailyMinsMap[log.date] || 0) + log.durationMinutes;
    });

    const dates = [];
    const today = new Date();
    const startDate = new Date();
    startDate.setDate(today.getDate() - 180); // 180 days contribution map
    
    // offset to start on sunday
    const startOffset = startDate.getDay();
    startDate.setDate(startDate.getDate() - startOffset);

    let temp = new Date(startDate);
    while (temp <= today) {
      dates.push(new Date(temp));
      temp.setDate(temp.getDate() + 1);
    }

    document.getElementById('heatmap-total-days').textContent = `Activity logged on ${Object.keys(dailyMinsMap).length} days`;

    dates.forEach(date => {
      const cell = document.createElement('div');
      const dateStr = date.toISOString().split('T')[0];
      const mins = dailyMinsMap[dateStr] || 0;

      let level = 0;
      if (mins > 0 && mins <= 30) level = 1;
      else if (mins > 30 && mins <= 60) level = 2;
      else if (mins > 60 && mins <= 120) level = 3;
      else if (mins > 120) level = 4;

      cell.className = `heatmap-cell level-${level}`;
      cell.title = `${dateStr}: ${mins} mins studied`;
      grid.appendChild(cell);
    });
  },

  // Mastery bar chart
  renderMasteryChart(syllabus) {
    const container = document.getElementById('analytics-mastery-chart');
    container.innerHTML = '';

    let red = 0, yellow = 0, green = 0;
    syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.status === 'green') green++;
          else if (topic.status === 'yellow') yellow++;
          else red++;
        });
      });
    });

    const total = red + yellow + green || 1;
    const items = [
      { name: 'Unstarted (Red)', count: red, pct: (red / total) * 100, color: 'var(--status-red)', glow: 'var(--status-red-glow)' },
      { name: 'Learning (Yellow)', count: yellow, pct: (yellow / total) * 100, color: 'var(--status-yellow)', glow: 'var(--status-yellow-glow)' },
      { name: 'Mastered (Green)', count: green, pct: (green / total) * 100, color: 'var(--status-green)', glow: 'var(--status-green-glow)' }
    ];

    items.forEach(item => {
      const column = document.createElement('div');
      column.style.cssText = 'display:flex; flex-direction:column; align-items:center; width:80px; height:100%; justify-content:flex-end; gap:8px;';

      const bar = document.createElement('div');
      bar.style.cssText = `width: 44px; height: ${Math.max(item.pct, 4)}%; background: ${item.color}; border-radius: 6px 6px 0 0; box-shadow: 0 0 10px ${item.glow}; transition: height 0.5s ease; position:relative;`;

      const tooltip = document.createElement('div');
      tooltip.style.cssText = 'position:absolute; bottom:100%; left:50%; transform:translateX(-50%); margin-bottom:6px; font-size:0.75rem; font-weight:700; color:white;';
      tooltip.textContent = `${item.count}`;
      bar.appendChild(tooltip);

      const label = document.createElement('div');
      label.style.cssText = 'font-size: 0.75rem; color: var(--text-muted); text-align: center; font-weight:600; line-height:1.2;';
      label.textContent = item.name;

      column.appendChild(bar);
      column.appendChild(label);
      container.appendChild(column);
    });
  },

  // Hours bar chart
  renderHoursChart(logs, syllabus) {
    const container = document.getElementById('analytics-hours-chart');
    container.innerHTML = '';

    if (!syllabus || syllabus.length === 0) {
      container.innerHTML = '<span style="color:var(--text-muted); font-size:0.9rem;">No subjects loaded.</span>';
      return;
    }

    const hoursMap = {};
    syllabus.forEach(p => {
      hoursMap[p.id] = 0;
    });

    logs.forEach(log => {
      if (hoursMap[log.paperId] !== undefined) {
        hoursMap[log.paperId] += log.durationMinutes / 60;
      }
    });

    const maxHours = Math.max(...Object.values(hoursMap), 10);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'bar-chart-svg');
    svg.setAttribute('viewBox', '0 0 450 200');
    svg.style.cssText = 'width:100%; height:100%;';

    svg.innerHTML = `
      <line x1="50" y1="30" x2="420" y2="30" stroke="rgba(255,255,255,0.05)" stroke-dasharray="4" />
      <line x1="50" y1="90" x2="420" y2="90" stroke="rgba(255,255,255,0.05)" stroke-dasharray="4" />
      <line x1="50" y1="150" x2="420" y2="150" stroke="rgba(255,255,255,0.05)" />
      
      <text x="40" y="33" text-anchor="end" fill="var(--text-muted)" font-size="10">${Math.round(maxHours)}h</text>
      <text x="40" y="93" text-anchor="end" fill="var(--text-muted)" font-size="10">${Math.round(maxHours / 2)}h</text>
      <text x="40" y="153" text-anchor="end" fill="var(--text-muted)" font-size="10">0h</text>
    `;

    syllabus.forEach((paper, i) => {
      const hrs = hoursMap[paper.id] || 0;
      const x = 70 + (i * 90);
      const barHeight = (hrs / maxHours) * 120;
      const y = 150 - barHeight;

      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', '36');
      rect.setAttribute('height', Math.max(barHeight, 2));
      rect.setAttribute('rx', '4');
      rect.setAttribute('fill', 'var(--primary)');
      rect.setAttribute('style', 'box-shadow: 0 0 10px var(--primary-glow); cursor:pointer;');

      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${paper.name}: ${Math.round(hrs * 10) / 10} hours`;
      rect.appendChild(title);

      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', x + 18);
      label.setAttribute('y', '170');
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', 'var(--text-muted)');
      label.setAttribute('font-size', '9');
      label.textContent = paper.name.split(':')[0];

      const value = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      value.setAttribute('x', x + 18);
      value.setAttribute('y', y - 6);
      value.setAttribute('text-anchor', 'middle');
      value.setAttribute('fill', '#fff');
      value.setAttribute('font-size', '9');
      value.setAttribute('font-weight', '700');
      value.textContent = `${Math.round(hrs * 10) / 10}h`;

      svg.appendChild(rect);
      svg.appendChild(label);
      svg.appendChild(value);
    });

    container.appendChild(svg);
  },

  // ================= GENERAL TOPICS NOTES & CHEAT SHEET RENDER =================
  renderNotes(state) {
    const listGrid = document.getElementById('notes-grid-elements');
    listGrid.innerHTML = '';

    // Render general notes
    let notesCount = 0;
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(chapter => {
        chapter.topics.forEach(topic => {
          if (topic.notes && topic.notes.trim()) {
            notesCount++;
            const div = document.createElement('div');
            div.className = 'glass-card';
            div.style.cssText = 'padding:18px; border-left:3px solid var(--secondary);';
            div.innerHTML = `
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                <span style="font-size:0.75rem; color:var(--text-muted); text-transform:uppercase; font-weight:700;">${paper.name.split(':')[0]} • ${chapter.name.split(':')[0]}</span>
                <button class="btn btn-secondary btn-sm" style="border:none; background:transparent; font-size:0.75rem; padding:2px 6px;" onclick="ui.openTopicDetailsModal('${topic.id}')">Edit</button>
              </div>
              <h4 style="font-size:1.05rem; font-weight:700; color:#fff; margin-bottom:10px;">${topic.name}</h4>
              <p style="font-size:0.9rem; line-height:1.4; color:var(--text-muted); white-space:pre-line;">${topic.notes}</p>
            `;
            listGrid.appendChild(div);
          }
        });
      });
    });

    if (notesCount === 0) {
      listGrid.innerHTML = '<span style="grid-column: span 12; text-align:center; color:var(--text-muted); padding:30px 0;">No topic study notes written yet. Click a topic in the Syllabus Tracker to add formulas and notes.</span>';
    }

    // Render Auto-compiled Cheat Sheet
    const cheatList = document.getElementById('cheat-sheet-list');
    cheatList.innerHTML = '';

    if (!state.pinnedNotes || state.pinnedNotes.length === 0) {
      cheatList.innerHTML = '<span style="color:var(--text-muted); font-size:0.9rem; padding:10px 0;">No notes pinned yet. Pin formulas inside a topic details modal to compile your quick-review cheat sheet!</span>';
      return;
    }

    // Group pinned notes by paper
    const grouped = {};
    state.pinnedNotes.forEach(pin => {
      const found = db.findTopic(state.syllabus, pin.topicId);
      if (found) {
        if (!grouped[found.paper.id]) {
          grouped[found.paper.id] = { name: found.paper.name, pins: [] };
        }
        grouped[found.paper.id].pins.push({ topic: found.topic, text: pin.noteText });
      }
    });

    Object.keys(grouped).forEach(paperId => {
      const subject = grouped[paperId];
      const div = document.createElement('div');
      div.className = 'glass-card';
      div.style.cssText = 'padding:20px;';
      
      let pinsHtml = '';
      subject.pins.forEach(p => {
        pinsHtml += `
          <div style="border-bottom:1px solid rgba(255,255,255,0.03); padding:10px 0; margin-bottom:6px;">
            <h5 style="color:var(--primary); font-size:0.95rem; font-weight:700; margin-bottom:4px;">📌 ${p.topic.name}</h5>
            <p style="font-size:0.9rem; line-height:1.4; color:var(--text-main); white-space:pre-line;">${p.text}</p>
          </div>
        `;
      });

      div.innerHTML = `
        <h3 style="font-family:var(--font-heading); color:#fff; font-size:1.15rem; border-bottom:1px solid var(--border-color); padding-bottom:8px; margin-bottom:12px;">${subject.name}</h3>
        ${pinsHtml}
      `;
      cheatList.appendChild(div);
    });
  },

  pinCurrentNoteToCheatSheet() {
    const topicId = document.getElementById('modal-topic-id').value;
    const noteText = document.getElementById('modal-topic-notes').value;
    if (!noteText.trim()) {
      alert("Please enter notes content before pinning to the cheat sheet.");
      return;
    }

    db.togglePinNote(topicId, noteText.trim());
    alert("📌 Cheat sheet pin updated!");
    this.renderAll();
  },

  exportCheatSheet() {
    const state = db.load();
    if (!state.pinnedNotes || state.pinnedNotes.length === 0) {
      alert("No notes pinned to the cheat sheet yet.");
      return;
    }

    let textContent = `COMPLED FORMULA AND CONCEPT CHEAT SHEET\nGenerated on: ${new Date().toLocaleDateString()}\n\n`;
    state.pinnedNotes.forEach(pin => {
      const found = db.findTopic(state.syllabus, pin.topicId);
      if (found) {
        textContent += `Subject: ${found.paper.name}\nTopic: ${found.topic.name}\n`;
        textContent += `--------------------------------------\n`;
        textContent += `${pin.noteText}\n\n`;
      }
    });

    const blob = new Blob([textContent], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `StudyTracker_CheatSheet_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
  },

  // ================= SETTINGS VIEW RENDER =================
  renderSettings(state) {
    document.getElementById('settings-track-select').value = state.track || 'custom';
    document.getElementById('settings-exam-date').value = state.settings.examDate || '';
    document.getElementById('settings-daily-target').value = state.settings.dailyTargetMinutes || 120;
    
    document.getElementById('settings-gemini-key').value = state.settings.geminiApiKey || '';
    document.getElementById('settings-buddy-name').value = state.settings.buddyName || '';
    document.getElementById('settings-buddy-progress').value = state.settings.buddyProgress || '';
    document.getElementById('settings-notifications-toggle').checked = state.settings.notificationsEnabled || false;
  },

  saveSettings() {
    const track = document.getElementById('settings-track-select').value;
    const examDate = document.getElementById('settings-exam-date').value;
    const dailyTarget = parseInt(document.getElementById('settings-daily-target').value, 10) || 120;

    const apiKey = document.getElementById('settings-gemini-key').value.trim();
    const buddyName = document.getElementById('settings-buddy-name').value.trim();
    const buddyProgress = parseInt(document.getElementById('settings-buddy-progress').value, 10) || 0;
    const notificationsEnabled = document.getElementById('settings-notifications-toggle').checked;

    const state = db.load();
    const oldTrack = state.track;

    if (track !== oldTrack) {
      if (confirm("Changing study tracks will reset your current progress. Do you wish to continue?")) {
        db.setTrack(track);
      }
    }

    // Request permission if toggle is turned on
    if (notificationsEnabled && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification("🔔 Study Reminders Enabled", {
            body: "You will receive desktop alerts for overdue revisions and Pomodoro completions!",
            icon: "icon-192.png"
          });
        } else {
          document.getElementById('settings-notifications-toggle').checked = false;
          alert("⚠️ Permission Denied: To enable reminders, please permit notification rights in your browser settings.");
          const s = db.load();
          s.settings.notificationsEnabled = false;
          db.save(s);
          ui.renderAll();
        }
      });
    }

    db.updateSettings({
      examDate,
      dailyTargetMinutes: dailyTarget,
      geminiApiKey: apiKey,
      buddyName,
      buddyProgress,
      notificationsEnabled
    });
    alert("Settings saved successfully!");
    this.renderAll();
  },

  triggerDailyReminders(state) {
    if (!state.settings.notificationsEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const todayStr = new Date().toISOString().split('T')[0];
    const lastSent = localStorage.getItem('last_study_reminder_date');
    if (lastSent === todayStr) return; // Already sent today!

    // Calculate revisions due today
    let dueCount = 0;
    state.syllabus.forEach(paper => {
      paper.chapters.forEach(ch => {
        ch.topics.forEach(t => {
          if (t.nextRevisionDue && t.nextRevisionDue <= todayStr && t.status !== 'green') {
            dueCount++;
          }
        });
      });
    });

    if (dueCount > 0) {
      new Notification("📚 Study Revision Reminder", {
        body: `You have ${dueCount} topics due for revision today. Don't let your streak break!`,
        icon: "icon-192.png"
      });
      localStorage.setItem('last_study_reminder_date', todayStr);
    }
  },

  // ================= VOICE NOTE RECORDING LOGIC =================
  async toggleVoiceRecording() {
    const topicId = document.getElementById('modal-topic-id').value;

    if (this.isRecordingVoice) {
      // Stop recording
      if (this.audioRecorder) {
        this.audioRecorder.stop();
      }
      this.isRecordingVoice = false;
      document.getElementById('btn-record-voice').classList.remove('recording');
      document.getElementById('voice-recorder-timer').style.display = 'none';
    } else {
      // Start recording
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Audio recording is not supported in this browser environment.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.audioChunks = [];
        this.audioRecorder = new MediaRecorder(stream);
        
        this.audioRecorder.ondataavailable = event => {
          this.audioChunks.push(event.data);
        };

        this.audioRecorder.onstop = () => {
          const audioBlob = new Blob(this.audioChunks, { type: 'audio/mpeg' });
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = () => {
            const base64Audio = reader.result;
            db.addVoiceNote(topicId, base64Audio, 15); // Saved voice note
            this.renderVoiceNotesList(topicId);
          };
          
          // Stop media stream tracks
          stream.getTracks().forEach(t => t.stop());
        };

        this.audioRecorder.start();
        this.isRecordingVoice = true;
        document.getElementById('btn-record-voice').classList.add('recording');
        
        // Show timer tick
        let secs = 0;
        document.getElementById('voice-recorder-timer').style.display = 'inline';
        document.getElementById('voice-recorder-timer').textContent = "00:00";
        this.voiceTimer = setInterval(() => {
          if (!this.isRecordingVoice) {
            clearInterval(this.voiceTimer);
            return;
          }
          secs++;
          const m = Math.floor(secs / 60).toString().padStart(2, '0');
          const s = (secs % 60).toString().padStart(2, '0');
          document.getElementById('voice-recorder-timer').textContent = `${m}:${s}`;
        }, 1000);

      } catch (err) {
        console.error("Failed to acquire microphone stream:", err);
        alert("Failed to start voice recorder. Please permit microphone permissions.");
      }
    }
  },

  renderVoiceNotesList(topicId) {
    const list = document.getElementById('modal-voice-notes-list');
    list.innerHTML = '';

    const state = db.load();
    const vns = (state.voiceNotes || []).filter(v => v.topicId === topicId);

    if (vns.length === 0) {
      list.innerHTML = '<span style="font-size:0.8rem; color:var(--text-muted);">No voice clips recorded. Click the mic button to log audio formula reminders!</span>';
      return;
    }

    vns.forEach(vn => {
      const row = document.createElement('div');
      row.className = 'voice-note-player';
      row.innerHTML = `
        <span style="font-size:0.75rem; color:var(--text-muted);">${vn.date}</span>
        <audio src="${vn.audioData}" controls style="height:24px; max-width:180px;"></audio>
        <button class="btn btn-secondary btn-sm" style="color:var(--status-red); border:none; background:transparent; padding:2px 6px;" onclick="ui.deleteVoiceNote('${vn.id}', '${topicId}')">Delete</button>
      `;
      list.appendChild(row);
    });
  },

  deleteVoiceNote(vnId, topicId) {
    db.deleteVoiceNote(vnId);
    this.renderVoiceNotesList(topicId);
  },

  // ================= AI DOUBT SOLVER INTERFACE =================
  async askAIDoubt() {
    const input = document.getElementById('modal-chat-input');
    const query = input.value.trim();
    if (!query) return;

    // Append student bubble
    this.appendChatBubble(query, 'student');
    input.value = '';

    const state = db.load();
    const topicId = document.getElementById('modal-topic-id').value;
    const found = db.findTopic(state.syllabus, topicId);
    const topicName = found ? found.topic.name : 'Concept';

    const typing = this.appendChatBubble('Thinking...', 'ai');

    const apiKey = state.settings.geminiApiKey;
    let explanation = '';

    if (apiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Explain the following doubt regarding "${topicName}": ${query}. Keep explanation concise (under 150 words) suitable for a study cheat sheet note.` }] }]
          })
        });

        const data = await response.json();
        explanation = data.candidates[0].content.parts[0].text;
      } catch (err) {
        console.error("AI Error:", err);
        explanation = "Error: Failed to fetch AI doubt explanation. Reverting to offline solver.";
      }
    } else {
      // Mock local responses
      explanation = `⚠️ [Gemini API Key Missing - Offline Fallback]\nTo resolve real doubts, please paste your Gemini API Key in Settings.\n\n[Conceptual Overview of ${topicName}]:\nRegarding your doubt "${query}", ensure you review related core formulas, practice corresponding mock test questions, and log any mistakes to isolate gaps in understanding.`;
    }

    typing.remove();
    this.appendChatBubble(explanation, 'ai');

    // Save answer into topic notes so the student doesn't lose it!
    const noteArea = document.getElementById('modal-topic-notes');
    const existing = noteArea.value.trim();
    noteArea.value = (existing ? existing + '\n\n' : '') + `❓ Doubt: ${query}\n💡 Answer:\n${explanation}`;
  },

  appendChatBubble(text, sender) {
    const history = document.getElementById('modal-chat-history');
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${sender}`;
    bubble.textContent = text;
    history.appendChild(bubble);
    history.scrollTop = history.scrollHeight;
    return bubble;
  },

  // AI Flashcard Generator
  async generateAIFlashcard() {
    const state = db.load();
    const topicId = document.getElementById('fc-topic-select').value;
    const found = db.findTopic(state.syllabus, topicId);
    if (!found) return;

    const apiKey = state.settings.geminiApiKey;
    if (!apiKey) {
      alert("⚠️ Gemini API Key Missing!\n\nTo auto-generate flashcards with AI, you need a Google Gemini API Key:\n1. Get a free API Key from Google AI Studio at: https://aistudio.google.com/\n2. Go to the Settings page in this app.\n3. Paste the key in the 'Gemini API Key' field and click 'Save Configurations'.");
      return;
    }

    const btn = document.getElementById('btn-ai-generate-card');
    const originalText = btn.textContent;
    btn.textContent = "🤖 Generating...";
    btn.disabled = true;

    let cardData = { q: '', a: '' };

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Generate a single short exam flashcard question and brief answer for the syllabus topic "${found.topic.name}" inside the subject "${found.paper.name}". Avoid generic responses; make it highly specific to this actual topic. Output exactly in JSON format: {"question": "...", "answer": "..."}` }] }]
        })
      });
      const data = await response.json();
      const jsonText = data.candidates[0].content.parts[0].text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(jsonText);
      cardData.q = parsed.question;
      cardData.a = parsed.answer;
    } catch (err) {
      console.error(err);
      alert("Error generating flashcard from Gemini API. Check your API key or network connection.");
      btn.textContent = originalText;
      btn.disabled = false;
      return;
    }

    document.getElementById('fc-question').value = cardData.q;
    document.getElementById('fc-answer').value = cardData.a;
    btn.textContent = originalText;
    btn.disabled = false;
    alert("🤖 AI Flashcard generated successfully!");
  },

  // Smart Study Plan Generator
  async generateSmartStudyPlan() {
    const state = db.load();
    
    // Compile weak/red/overdue elements to feed into prompt
    let redCount = 0;
    let overdueItems = [];
    const todayStr = new Date().toISOString().split('T')[0];
    
    state.syllabus.forEach(p => {
      p.chapters.forEach(c => {
        c.topics.forEach(t => {
          if (t.status === 'red') redCount++;
          if (t.nextRevisionDue && t.nextRevisionDue < todayStr) overdueItems.push(t.name);
        });
      });
    });

    const apiKey = state.settings.geminiApiKey;
    let planResult = '';

    const loadingPlan = document.createElement('div');
    loadingPlan.id = 'plan-loader-overlay';
    loadingPlan.className = 'modal-overlay open';
    loadingPlan.innerHTML = `<div class="modal-card" style="max-width:300px; padding:30px; text-align:center;"><h3>Generating AI Study Plan...</h3></div>`;
    document.body.appendChild(loadingPlan);

    if (apiKey) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `Create a day-by-day 7-day revision plan. The student has ${redCount} unstarted topics and overdue revisions: ${overdueItems.slice(0, 5).join(', ')}. Keep it actionable and short.` }] }]
          })
        });
        const data = await response.json();
        planResult = data.candidates[0].content.parts[0].text;
      } catch (err) {
        planResult = "Error connecting to AI. Here is a default plan:\n\nMon-Wed: Revise overdue topics.\nThu-Fri: Study unstarted red topics.\nSat-Sun: Attempt full mock test and log mistakes.";
      }
    } else {
      planResult = `⚠️ [Gemini API Key Missing - Offline Fallback Plan]\nTo get a fully tailored AI study plan, please paste your Gemini API Key in Settings.\n\nHere is your backlog 7-Day study plan:\n\nDay 1-3: Target overdue revisions (${overdueItems.slice(0, 3).join(', ') || 'None currently outstanding'}).\nDay 4-5: Work on unstarted Red topics to reduce overall backlog.\nDay 6-7: Attempt mock tests and review logged mistakes.`;
    }

    loadingPlan.remove();

    const planModal = document.createElement('div');
    planModal.id = 'plan-result-modal';
    planModal.className = 'modal-overlay open';
    planModal.innerHTML = `
      <div class="modal-card" style="max-width:550px;">
        <div class="modal-header">
          <h3>Your AI 7-Day Study Plan</h3>
          <button class="modal-close-btn" onclick="document.getElementById('plan-result-modal').remove()">❌</button>
        </div>
        <div class="modal-body" style="white-space:pre-line; line-height:1.5; font-size:0.95rem;">
          ${planResult}
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" onclick="document.getElementById('plan-result-modal').remove()">Close</button>
        </div>
      </div>
    `;
    document.body.appendChild(planModal);
  },

  // ================= GENERAL MODALS AND DROPDOWNS HELPERS =================
  openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('open');
  },

  closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('open');
  },

  // Prefill and open Topic Details modal
  openTopicDetailsModal(topicId) {
    const state = db.load();
    const found = db.findTopic(state.syllabus, topicId);
    if (!found) return;

    const { topic } = found;

    document.getElementById('modal-topic-id').value = topic.id;
    document.getElementById('modal-topic-title').textContent = topic.name;
    document.getElementById('modal-topic-notes').value = topic.notes || '';
    document.getElementById('modal-topic-last-studied').value = topic.lastStudied || '';
    document.getElementById('modal-topic-last-revised').value = topic.lastRevised || '';
    document.getElementById('modal-topic-next-due').value = topic.nextRevisionDue || '';
    document.getElementById('modal-topic-level').value = topic.revisionLevel || 0;

    // Reset doubt chat box
    document.getElementById('modal-chat-history').innerHTML = `<div class="chat-bubble ai">Hi! Ask me any doubt about "${topic.name}" and we can save it as a study note.</div>`;

    // Fill confidence selector
    this.modalTopicConfidence = topic.confidence || 1;
    this.renderModalTopicStars(this.modalTopicConfidence);

    // Exam tag states
    const tags = state.examTags[topic.id] || [];
    this.updateExamTagButtons(tags);

    // Audio notes
    this.renderVoiceNotesList(topic.id);

    this.openModal('modal-topic-details');
  },

  renderModalTopicStars(value) {
    const container = document.getElementById('modal-topic-stars');
    container.innerHTML = '';
    for (let s = 1; s <= 5; s++) {
      const star = document.createElement('span');
      star.className = 'star-btn';
      star.textContent = '★';
      star.style.color = s <= value ? 'var(--status-yellow)' : 'var(--text-muted)';
      star.onclick = () => {
        this.modalTopicConfidence = s;
        this.renderModalTopicStars(s);
      };
      container.appendChild(star);
    }
  },

  updateExamTagButtons(tags) {
    const pastBtn = document.getElementById('btn-tag-past-paper');
    const rtpBtn = document.getElementById('btn-tag-rtp-mtp');

    if (tags.includes('past_paper')) {
      pastBtn.style.background = 'rgba(0, 240, 255, 0.15)';
      pastBtn.style.borderColor = 'var(--primary)';
    } else {
      pastBtn.style.background = '';
      pastBtn.style.borderColor = '';
    }

    if (tags.includes('rtp_mtp')) {
      rtpBtn.style.background = 'rgba(157, 78, 221, 0.15)';
      rtpBtn.style.borderColor = 'var(--secondary)';
    } else {
      rtpBtn.style.background = '';
      rtpBtn.style.borderColor = '';
    }
  },

  toggleExamTag(tag) {
    const topicId = document.getElementById('modal-topic-id').value;
    db.toggleTopicExamTag(topicId, tag);
    const state = db.load();
    const tags = state.examTags[topicId] || [];
    this.updateExamTagButtons(tags);
    this.renderAll();
  },

  saveTopicDetails() {
    const id = document.getElementById('modal-topic-id').value;
    const notes = document.getElementById('modal-topic-notes').value;
    const lastStudied = document.getElementById('modal-topic-last-studied').value;
    const lastRevised = document.getElementById('modal-topic-last-revised').value;
    const nextRevisionDue = document.getElementById('modal-topic-next-due').value;
    const revisionLevel = parseInt(document.getElementById('modal-topic-level').value, 10) || 0;

    const updates = {
      notes,
      lastStudied: lastStudied || undefined,
      lastRevised: lastRevised || undefined,
      nextRevisionDue: nextRevisionDue || undefined,
      revisionLevel,
      confidence: this.modalTopicConfidence || 1
    };

    db.updateTopic(id, updates);
    this.closeModal('modal-topic-details');
    this.renderAll();
  },

  // Study log modal population
  openStudyLogModal() {
    this.syncSyllabusDropdowns('log-paper-select', 'log-chapter-select', 'log-topic-select');
    document.getElementById('log-notes').value = '';
    this.openModal('modal-study-log');
  },

  saveStudyLog() {
    const paperId = document.getElementById('log-paper-select').value;
    const chapterId = document.getElementById('log-chapter-select').value;
    const topicId = document.getElementById('log-topic-select').value;
    const duration = document.getElementById('log-duration').value;
    const notes = document.getElementById('log-notes').value;

    if (!topicId || !duration) {
      alert("Please select a topic and fill out details.");
      return;
    }

    db.addStudyLog(paperId, chapterId, topicId, duration, notes.trim());
    this.closeModal('modal-study-log');
    this.renderAll();
  },

  // Mock score manual modal
  openMockTestModal() {
    const state = db.load();
    const select = document.getElementById('mock-paper-select');
    select.innerHTML = state.syllabus.map(p => `<option value="${p.id}">${p.name}</option>`).join('');

    document.getElementById('mock-title').value = '';
    document.getElementById('mock-obtained').value = '';
    document.getElementById('mock-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('mock-notes').value = '';

    this.syncMockTopicBreakdown();
    this.openModal('modal-mock-test');
  },

  syncMockTopicBreakdown() {
    const paperId = document.getElementById('mock-paper-select').value;
    const container = document.getElementById('mock-topics-performance-list');
    container.innerHTML = '';

    const state = db.load();
    const paper = state.syllabus.find(p => p.id === paperId);
    if (!paper) return;

    paper.chapters.forEach(ch => {
      ch.topics.forEach(t => {
        const div = document.createElement('div');
        div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.02); padding:6px 0;';
        div.innerHTML = `
          <span style="font-size:0.85rem;">${t.name}</span>
          <div class="status-btn-group">
            <button type="button" class="status-badge-btn red" onclick="ui.setMockTopicPerf('${t.id}', 'weak', this)">W</button>
            <button type="button" class="status-badge-btn yellow" onclick="ui.setMockTopicPerf('${t.id}', 'moderate', this)">M</button>
            <button type="button" class="status-badge-btn green active" onclick="ui.setMockTopicPerf('${t.id}', 'strong', this)">S</button>
          </div>
        `;
        container.appendChild(div);
      });
    });

    this.mockTopicPerformance = {};
    // Default all topics performance to strong/strong
    paper.chapters.forEach(ch => {
      ch.topics.forEach(t => {
        this.mockTopicPerformance[t.id] = 'strong';
      });
    });
  },

  setMockTopicPerf(topicId, val, btn) {
    this.mockTopicPerformance[topicId] = val;
    // toggle active states
    const siblings = btn.parentNode.querySelectorAll('button');
    siblings.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  },

  saveMockTest() {
    const title = document.getElementById('mock-title').value;
    const date = document.getElementById('mock-date').value;
    const paperId = document.getElementById('mock-paper-select').value;
    const obtained = document.getElementById('mock-obtained').value;
    const total = document.getElementById('mock-total').value;
    const notes = document.getElementById('mock-notes').value;

    if (!title.trim() || !obtained || !total) {
      alert("Please fill all details.");
      return;
    }

    db.addMockTest(title.trim(), date, paperId, total, obtained, this.mockTopicPerformance, notes.trim());
    this.closeModal('modal-mock-test');
    this.renderAll();
  },

  // Dropdown cascades loaders
  syncSyllabusDropdowns(paperSelId, chapterSelId, topicSelId) {
    const state = db.load();
    const paperSelect = document.getElementById(paperSelId);
    const chapterSelect = document.getElementById(chapterSelId);
    
    const paperId = paperSelect.value;
    
    // Fill paper options if empty
    if (paperSelect.children.length === 0) {
      paperSelect.innerHTML = state.syllabus.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    }

    const currentPaper = state.syllabus.find(p => p.id === (paperId || state.syllabus[0]?.id));
    if (currentPaper) {
      chapterSelect.innerHTML = currentPaper.chapters.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
      this.syncTopicDropdown(chapterSelId, topicSelId);
    } else {
      chapterSelect.innerHTML = '';
      document.getElementById(topicSelId).innerHTML = '';
    }
  },

  syncTopicDropdown(chapterSelId, topicSelId) {
    const state = db.load();
    const chapterId = document.getElementById(chapterSelId).value;
    const topicSelect = document.getElementById(topicSelId);

    let foundChapter = null;
    for (let paper of state.syllabus) {
      foundChapter = paper.chapters.find(c => c.id === chapterId);
      if (foundChapter) break;
    }

    if (foundChapter) {
      topicSelect.innerHTML = foundChapter.topics.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    } else {
      topicSelect.innerHTML = '';
    }
  },

  populateTopicSelection(selectId) {
    const state = db.load();
    const select = document.getElementById(selectId);
    select.innerHTML = '';

    state.syllabus.forEach(paper => {
      paper.chapters.forEach(ch => {
        ch.topics.forEach(t => {
          const opt = document.createElement('option');
          opt.value = t.id;
          opt.textContent = `${paper.name.split(':')[0]} • ${t.name}`;
          select.appendChild(opt);
        });
      });
    });
  },

  // Settings database triggers
  exportBackup() {
    const state = db.load();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `StudyTracker_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  },

  importBackup(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const success = db.importData(event.target.result);
      if (success) {
        alert("Backup database restored successfully!");
        this.renderAll();
      } else {
        alert("Invalid file format. Failed to restore backup.");
      }
    };
    reader.readAsText(file);
  },

  resetDatabase() {
    if (confirm("Are you sure you want to delete all local study history and settings? This cannot be undone.")) {
      db.reset();
      alert("App data reset successfully.");
      window.location.reload();
    }
  }
};
