//! 课程实验与上游分开。直接读原生文件，调用 Strek 的公开接口，SVG 写到标准输出。
use editor_core::{Document, Editor};
use render_svg::to_svg_string_export_with_view_box;

const TIDE: &str = include_str!("../art/03-潮汐.strek.json");

fn export(editor: &mut Editor) -> Option<String> {
    let art = editor.artwork_snapshot()?;
    let size = art.bounds.max - art.bounds.min;
    Some(to_svg_string_export_with_view_box(
        &art.display_list,
        art.bounds.min,
        size,
    ))
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let raw = match std::env::args_os().nth(1) {
        Some(path) => std::fs::read_to_string(path)?,
        None => TIDE.to_owned(),
    };
    let document = Document::from_json(&raw)?;
    let mut editor = Editor::from_document(document);
    let svg = export(&mut editor).ok_or("没有可见图形")?;
    println!("{svg}");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use editor_core::{
        EditorAction, GridSettings, InputEvent, Modifiers, MouseButton, PathAnchor, PathCmd,
        PathContour, PathData, SnapEngine, SnapKind, SnapPoint, SnapSettings, View,
    };
    use glam::Vec2;

    #[test]
    fn grid_settings_and_projection() {
        let grid = GridSettings::default();
        assert_eq!((grid.spacing, grid.major_every), (10.0, 5));
        assert!(GridSettings::new(0.0, 5).is_err());
        assert!(GridSettings::new(20.0, 11).is_err());
        let view = View {
            pan: Vec2::splat(20.0),
            zoom: 2.0,
        };
        assert_eq!(view.to_world(Vec2::splat(120.0)), Vec2::splat(50.0));
    }

    #[test]
    fn exactly_six_pixels_does_not_snap() {
        let mut engine = SnapEngine::new();
        engine.config.snap_to_grid = true;
        engine.config.grid_spacing = 20.0;
        engine.config.threshold = 6.0;
        let p = SnapPoint::new(Vec2::splat(103.0), SnapKind::Corner, None);
        assert!(engine.find_snap(&[p], Vec2::ZERO, 1.0).has_snap());
        assert!(!engine.find_snap(&[p], Vec2::ZERO, 2.0).has_snap());
    }

    // 将一次落点或拖动交给原库，测试练习中的规则是否与真实事件一致。
    fn drag(editor: &mut Editor, start: [f32; 2], end: [f32; 2]) {
        let button = MouseButton::Left;
        let modifiers = Modifiers::default();
        let position = Vec2::from(start);
        editor.handle_event(InputEvent::PointerDown {
            position,
            button,
            modifiers,
        });
        let position = Vec2::from(end);
        editor.handle_event(InputEvent::PointerMove {
            position,
            modifiers,
        });
        editor.handle_event(InputEvent::PointerUp {
            position,
            button,
            modifiers,
        });
    }

    #[test]
    fn same_input_different_tools() {
        let mut editor = Editor::new();
        editor
            .set_grid_settings(GridSettings::new(20.0, 4).unwrap())
            .unwrap();
        editor
            .set_snap_settings(SnapSettings {
                enabled: true,
                objects: false,
                guides: false,
                grid: true,
                tolerance: 6.0,
            })
            .unwrap();
        editor.execute_action(EditorAction::ToolRectangle);
        drag(&mut editor, [103.0, 103.0], [299.0, 299.0]);
        let rect = export(&mut editor).unwrap();
        assert!(rect.contains("100.000000,100.000000"), "{rect}");
        editor.execute_action(EditorAction::ToolPen);
        drag(&mut editor, [103.0, 403.0], [103.0, 403.0]);
        drag(&mut editor, [260.0, 360.0], [320.0, 360.0]);
        drag(&mut editor, [457.0, 403.0], [457.0, 403.0]);
        editor.execute_action(EditorAction::FinishEditing);
        let pen = export(&mut editor).unwrap();
        assert!(pen.contains("103.000000,360.000000"));
        assert!(pen.contains("C0.000 43.000 97.000 0.000 157.000 0.000"));
        editor.execute_action(EditorAction::Undo);
        assert_eq!(export(&mut editor).unwrap(), rect);
        editor.execute_action(EditorAction::Redo);
        assert_eq!(export(&mut editor).unwrap(), pen);
    }

    #[test]
    fn relative_handles_become_absolute_control_points() {
        let a = PathAnchor::corner(Vec2::new(240.0, 320.0));
        let b = PathAnchor::mirrored(
            Vec2::new(340.0, 280.0),
            Vec2::new(-60.0, 0.0),
            Vec2::new(60.0, 0.0),
        );
        let path = PathData {
            contours: vec![PathContour::open([a, b])],
        };
        assert_eq!(
            path.to_commands(),
            vec![
                PathCmd::MoveTo(a.position),
                PathCmd::CubicTo {
                    c1: a.position,
                    c2: Vec2::new(280.0, 280.0),
                    p: b.position
                }
            ]
        );
        let circle = PathData::ellipse(340.0, 220.0, 120.0, 120.0);
        assert_eq!(
            circle
                .to_commands()
                .iter()
                .filter(|c| matches!(c, PathCmd::CubicTo { .. }))
                .count(),
            4
        );
    }

    #[test]
    fn three_native_documents_match_desktop_exports() {
        for (raw, expected) in [
            (
                include_str!("../art/01-夜空.strek.json"),
                include_str!("../art/01-夜空.svg"),
            ),
            (
                include_str!("../art/02-远浪.strek.json"),
                include_str!("../art/02-远浪.svg"),
            ),
            (TIDE, include_str!("../art/03-潮汐.svg")),
        ] {
            let document = Document::from_json(raw).unwrap();
            assert_eq!(document.grid.spacing, 20.0);
            let saved = document.to_json().unwrap();
            let mut reopened = Editor::from_document(Document::from_json(&saved).unwrap());
            assert_eq!(export(&mut reopened).unwrap(), expected.trim());
        }
        assert!(Document::from_json("{}").is_err());
    }
}
